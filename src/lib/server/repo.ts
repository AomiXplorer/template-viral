/**
 * The catalog repository. One module owns every read of template data so the
 * rest of the app never touches the JSON file, and so the expensive work
 * (indexing, sorting, counting) happens once per process instead of per request.
 *
 * There is no N+1 here: related templates and package members are resolved from
 * prebuilt indexes in a single pass, and `getMany` de-duplicates ids before it
 * looks anything up.
 */
import raw from "../../../data/templates.json";
import type { CatalogPage, PackageSummary, TemplateDetail, TemplateSpec, TemplateSummary } from "../types";
import { catalogCache } from "./cache";
import { compareSort, decodeCursor, encodeCursor, isAfterCursor, type CatalogQuery, type SortKey } from "./query";

const all = raw.templates as unknown as TemplateSpec[];
const packages = raw.packages as unknown as Array<{ id: string; title: string; projectIds: string[] }>;

const byId = new Map<string, TemplateSpec>();
for (const template of all) byId.set(template.id, template);

const byPackage = new Map<string, TemplateSpec[]>();
for (const template of all) {
  if (!template.packageId) continue;
  const bucket = byPackage.get(template.packageId) ?? [];
  bucket.push(template);
  byPackage.set(template.packageId, bucket);
}

const byApp = new Map<string, TemplateSpec[]>();
const byRatio = new Map<string, TemplateSpec[]>();
for (const template of all) {
  const appBucket = byApp.get(template.app) ?? [];
  appBucket.push(template);
  byApp.set(template.app, appBucket);
  const ratioBucket = byRatio.get(template.ratio) ?? [];
  ratioBucket.push(template);
  byRatio.set(template.ratio, ratioBucket);
}

export function toSummary(template: TemplateSpec): TemplateSummary {
  return {
    id: template.id,
    title: template.title,
    app: template.app,
    ratio: template.ratio,
    width: template.width,
    height: template.height,
    duration: template.duration,
    slots: template.slots,
    tier: template.tier,
    ai: template.ai,
    palette: template.palette,
    recipe: template.recipe,
    ...(template.packageId ? { packageId: template.packageId } : {}),
    spec: template,
  };
}

function searchHaystack(template: TemplateSpec): string {
  // Built once per template and cached on the object, not per query.
  const cached = haystacks.get(template.id);
  if (cached) return cached;
  const value = `${template.title} ${template.app} ${template.ratio} ${template.recipe} ${template.slots} photos`.toLowerCase();
  haystacks.set(template.id, value);
  return value;
}
const haystacks = new Map<string, string>();

export const catalogCounts = {
  all: all.length,
  ai: all.filter((t) => t.ai).length,
  mine: 0,
};

export function listTemplates(query: CatalogQuery): CatalogPage {
  const cacheKey = JSON.stringify(query);
  const cached = catalogCache.get(cacheKey) as CatalogPage | undefined;
  if (cached) return cached;

  const sort: SortKey = query.sort ?? "newest";
  let pool = query.app ? byApp.get(query.app) ?? [] : all;
  if (query.ratio) pool = pool.filter((t) => t.ratio === query.ratio);
  if (query.slots) pool = pool.filter((t) => t.slots === query.slots);
  if (query.tier) pool = pool.filter((t) => t.tier === query.tier);
  if (query.ai !== undefined) pool = pool.filter((t) => t.ai === query.ai);
  if (query.q) {
    const needle = query.q.trim().toLowerCase().slice(0, 80);
    if (needle) pool = pool.filter((t) => searchHaystack(t).includes(needle));
  }

  const sorted = [...pool].sort((a, b) => compareSort(sort, a as unknown as Record<string, unknown>, b as unknown as Record<string, unknown>));
  let start = 0;
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor);
    if (cursor) {
      const index = sorted.findIndex((t) => isAfterCursor(sort, t as unknown as Record<string, unknown>, cursor));
      start = index === -1 ? sorted.length : index;
    }
  }
  const slice = sorted.slice(start, start + query.limit);
  const last = slice[slice.length - 1];
  const next = last && start + query.limit < sorted.length
    ? encodeCursor(sortValueOf(sort, last), last.id)
    : null;

  const page: CatalogPage = { items: slice.map(toSummary), next, counts: catalogCounts };
  catalogCache.set(cacheKey, page, 120_000);
  return page;
}

function sortValueOf(sort: SortKey, template: TemplateSpec): string | number {
  switch (sort) {
    case "views":
      return template.views;
    case "duration":
      return template.duration;
    case "slots":
      return template.slots;
    case "title":
      return template.title;
    default:
      return template.createdAt;
  }
}

export function getTemplate(id: string): TemplateSpec | null {
  return byId.get(id) ?? null;
}

/** Batch load: one pass, de-duplicated, no repeated work per id. */
export function getMany(ids: string[]): TemplateSummary[] {
  const seen = new Set<string>();
  const out: TemplateSummary[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const template = byId.get(id);
    if (template) out.push(toSummary(template));
  }
  return out;
}

/** Similarity scoring over the prebuilt ratio/app indexes. */
export function relatedTo(id: string, limit = 6): TemplateSummary[] {
  const template = byId.get(id);
  if (!template) return [];
  const scored: Array<{ template: TemplateSpec; score: number }> = [];
  const candidates = new Set<TemplateSpec>([...(byRatio.get(template.ratio) ?? []), ...(byApp.get(template.app) ?? [])]);
  for (const candidate of candidates) {
    if (candidate.id === id) continue;
    let score = 0;
    if (candidate.ratio === template.ratio) score += 4;
    if (candidate.app === template.app) score += 3;
    if (candidate.slots === template.slots) score += 3;
    if (candidate.recipe === template.recipe) score += 2;
    score -= Math.abs(candidate.duration - template.duration) * 0.05;
    scored.push({ template: candidate, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.template.id.localeCompare(b.template.id))
    .slice(0, limit)
    .map((entry) => toSummary(entry.template));
}

export function getDetail(id: string): TemplateDetail | null {
  const template = byId.get(id);
  if (!template) return null;
  const pkg = template.packageId ? packages.find((p) => p.id === template.packageId) : undefined;
  return {
    ...toSummary(template),
    related: relatedTo(id),
    ...(pkg
      ? {
          package: {
            id: pkg.id,
            title: pkg.title,
            projects: getMany(pkg.projectIds).map((t) => ({ id: t.id, title: t.title, ratio: t.ratio })),
          },
        }
      : {}),
  };
}

export function getPackage(id: string): (PackageSummary & { spec: TemplateSpec }) | null {
  const pkg = packages.find((p) => p.id === id);
  if (!pkg) return null;
  const members = byPackage.get(id) ?? [];
  const cover = members[0];
  if (!cover) return null;
  return {
    id: pkg.id,
    title: pkg.title,
    projects: members.map((t) => ({ id: t.id, title: t.title, ratio: t.ratio })),
    cover: toSummary(cover),
    spec: cover,
  };
}

export function listPackages(): PackageSummary[] {
  return packages
    .map((pkg) => getPackage(pkg.id))
    .filter((p): p is PackageSummary & { spec: TemplateSpec } => Boolean(p))
    .map(({ spec: _spec, ...rest }) => rest);
}

/** Facet counts for the SEO hub pages (ratio and photo-count landing pages). */
export function facets(app?: string): { ratios: Array<{ ratio: string; count: number }>; slots: Array<{ slots: number; count: number }> } {
  const pool = app ? byApp.get(app) ?? [] : all;
  const ratioMap = new Map<string, number>();
  const slotMap = new Map<number, number>();
  for (const template of pool) {
    ratioMap.set(template.ratio, (ratioMap.get(template.ratio) ?? 0) + 1);
    slotMap.set(template.slots, (slotMap.get(template.slots) ?? 0) + 1);
  }
  return {
    ratios: [...ratioMap.entries()].map(([ratio, count]) => ({ ratio, count })).sort((a, b) => b.count - a.count),
    slots: [...slotMap.entries()].map(([slots, count]) => ({ slots, count })).sort((a, b) => a.slots - b.slots),
  };
}

export function allIds(): string[] {
  return all.map((t) => t.id);
}

export function totalDuration(): number {
  return all.reduce((sum, t) => sum + t.duration, 0);
}
