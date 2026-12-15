import type { CatalogQuery, SortKey } from "./server/query";
import type { TemplateApp, TemplateRatio } from "./types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const SORTS: SortKey[] = ["newest", "oldest", "views", "duration", "slots", "title"];
const RATIOS: TemplateRatio[] = ["9:16", "1:1", "4:5", "16:9"];
const APPS: TemplateApp[] = ["alight-motion", "capcut"];

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** One place that turns untrusted query params into a typed catalog query. */
export function parseCatalogQuery(params: RawSearchParams, limit = 24): CatalogQuery {
  const app = first(params.app);
  const ratio = first(params.ratio);
  const slots = Number(first(params.slots) ?? "");
  const sort = first(params.sort);
  const q = first(params.q);
  const cursor = first(params.cursor);

  return {
    limit: Math.min(48, Math.max(1, Number(first(params.limit) ?? limit) || limit)),
    ...(app && APPS.includes(app as TemplateApp) ? { app } : {}),
    ...(ratio && RATIOS.includes(ratio as TemplateRatio) ? { ratio } : {}),
    ...(Number.isInteger(slots) && slots >= 1 && slots <= 12 ? { slots } : {}),
    ...(sort && SORTS.includes(sort as SortKey) ? { sort: sort as SortKey } : {}),
    ...(q ? { q: q.slice(0, 80) } : {}),
    ...(cursor ? { cursor } : {}),
  };
}

/** The same filters, minus pagination, for client-side "load more" requests. */
export function queryToSearch(query: CatalogQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (query.app) out.app = query.app;
  if (query.ratio) out.ratio = query.ratio;
  if (query.slots) out.slots = String(query.slots);
  if (query.sort) out.sort = query.sort;
  if (query.q) out.q = query.q;
  out.limit = String(query.limit);
  return out;
}
