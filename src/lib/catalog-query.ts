import type { CatalogQuery } from "./server/catalog";
import type { TemplateApp, TemplateRatio } from "./types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const RATIOS: TemplateRatio[] = ["9:16", "1:1", "4:5", "16:9"];
const APPS: TemplateApp[] = ["alight-motion", "capcut"];

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** One place that turns untrusted query params into a typed catalog query. */
export function parseCatalogQuery(params: RawSearchParams, limit = 24): CatalogQuery {
  const app = first(params.app);
  const ratio = first(params.ratio);
  const slots = Number(first(params.slots) ?? "");
  const q = first(params.q);
  const next = first(params.next);

  return {
    limit: Math.min(48, Math.max(1, Number(first(params.limit) ?? limit) || limit)),
    ...(app && APPS.includes(app as TemplateApp) ? { app: app as TemplateApp } : {}),
    ...(ratio && RATIOS.includes(ratio as TemplateRatio) ? { ratio: ratio as TemplateRatio } : {}),
    ...(Number.isInteger(slots) && slots >= 1 && slots <= 24 ? { slots } : {}),
    ...(q ? { q: q.slice(0, 80) } : {}),
    ...(next && /^\d{1,7}$/.test(next) ? { next } : {}),
  };
}

/** The same filters, minus pagination, for client-side "load more" requests. */
export function queryToSearch(query: CatalogQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (query.app) out.app = query.app;
  if (query.ratio) out.ratio = query.ratio;
  if (query.slots) out.slots = String(query.slots);
  if (query.q) out.q = query.q;
  out.limit = String(query.limit);
  return out;
}
