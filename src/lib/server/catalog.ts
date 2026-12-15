/**
 * Catalog reads. Thin by design: the upstream is the source of truth, so this
 * module only translates query shapes, keeps pagination honest, and caches the
 * expensive aggregate (facet counts).
 *
 * Pagination note: upstream paginates by `offset` and reports the next offset as
 * `next`. We expose that string as an opaque cursor, validate it is numeric, and
 * translate it back to `offset` on the way out, so a caller cannot inject an
 * arbitrary value.
 */
import type { CatalogPage, TemplateDetail, TemplateRatio, TemplateSummary } from "../types";
import { HttpError } from "./http";
import { upstreamJson } from "./upstream";

export interface CatalogQuery {
  limit: number;
  next?: string;
  app?: "alight-motion" | "capcut";
  ratio?: TemplateRatio;
  slots?: number;
  q?: string;
}

const APP_IDS = ["alight-motion", "capcut"] as const;
const RATIOS = new Set<TemplateRatio>(["9:16", "1:1", "4:5", "16:9"]);

/** Builds the upstream query string from an already-validated query object. */
export function upstreamQuery(query: CatalogQuery): string {
  const params = new URLSearchParams();
  params.set("limit", String(query.limit));
  // Upstream paginates with `offset`; it reports the next offset as `next`.
  if (query.next) params.set("offset", query.next);
  if (query.app) params.set("app", query.app);
  if (query.ratio) params.set("ratio", query.ratio);
  if (query.slots) params.set("slots", String(query.slots));
  if (query.q) params.set("q", query.q);
  return params.toString();
}

export async function listTemplates(query: CatalogQuery): Promise<CatalogPage> {
  const page = await upstreamJson<CatalogPage>(`/api/templates?${upstreamQuery(query)}`, {
    ttl: 45_000,
    timeoutMs: 7000,
    fallback: { items: [], next: null, counts: { all: 0, ai: 0, mine: 0 } },
  });
  return {
    items: Array.isArray(page.items) ? page.items : [],
    next: page.next ?? null,
    counts: page.counts ?? { all: 0, ai: 0, mine: 0 },
  };
}

export function validId(id: string): boolean {
  return /^[A-Za-z0-9_-]{1,32}$/.test(id);
}

export async function getDetail(id: string): Promise<TemplateDetail | null> {
  if (!validId(id)) return null;
  try {
    return await upstreamJson<TemplateDetail>(`/api/t/${encodeURIComponent(id)}`, { ttl: 60_000, timeoutMs: 7000 });
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Facet counts for the ratio and photo-count chips. There is no aggregate
 * endpoint upstream, so each facet is one `limit=1` call and the whole set is
 * cached for ten minutes: five cheap reads per ten minutes, not per page view.
 */
export interface Facets {
  ratios: Array<{ ratio: string; count: number }>;
  slots: Array<{ slots: number; count: number }>;
  apps: Array<{ app: string; count: number }>;
  total: number;
}

const RATIO_LIST: TemplateRatio[] = ["9:16", "1:1", "4:5", "16:9"];
const SLOT_LIST = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16];

async function countFor(params: string): Promise<number> {
  const page = await upstreamJson<CatalogPage>(`/api/templates?limit=1&${params}`, {
    ttl: 600_000,
    timeoutMs: 6000,
    fallback: { items: [], next: null, counts: { all: 0, ai: 0, mine: 0 } },
  });
  return page.counts?.all ?? 0;
}

export async function facets(app?: "alight-motion" | "capcut"): Promise<Facets> {
  const scope = app ? `app=${app}&` : "";
  const [total, ...rest] = await Promise.all([
    countFor(scope.slice(0, -1)),
    ...RATIO_LIST.map((ratio) => countFor(`${scope}ratio=${encodeURIComponent(ratio)}`)),
    ...SLOT_LIST.map((slots) => countFor(`${scope}slots=${slots}`)),
  ]);
  const ratios = RATIO_LIST.map((ratio, index) => ({ ratio, count: rest[index] ?? 0 })).filter((entry) => entry.count > 0);
  const slots = SLOT_LIST.map((value, index) => ({ slots: value, count: rest[RATIO_LIST.length + index] ?? 0 })).filter(
    (entry) => entry.count > 0,
  );
  const apps = app
    ? []
    : await Promise.all(
        [...APP_IDS].map(async (id) => ({ app: id, count: await countFor(`app=${id}`) })),
      );
  return { ratios, slots, apps: apps.filter((entry) => entry.count > 0), total };
}

export { previewUrl, coverUrl } from "../media";

/** Parses and validates a client-supplied cursor. */
export function parseNext(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  if (!/^\d{1,7}$/.test(raw)) throw new HttpError(422, "validation_failed", "Invalid cursor.");
  return raw;
}
