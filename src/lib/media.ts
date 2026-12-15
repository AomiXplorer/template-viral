/**
 * Public media URLs for the template source. Client-safe: only reads a
 * NEXT_PUBLIC value, so cards and players can import it without pulling the
 * server layer into the browser bundle.
 */
const BASE = (process.env.NEXT_PUBLIC_UPSTREAM_BASE ?? "https://templateviral.web.id").replace(/\/$/, "");

export function previewUrl(template: { id: string; preview_v?: string; preview_av1?: boolean }): string {
  const params = new URLSearchParams();
  if (template.preview_v) params.set("v", template.preview_v);
  if (template.preview_av1) params.set("codec", "av1");
  const query = params.toString();
  return `${BASE}/api/t/${encodeURIComponent(template.id)}/preview${query ? `?${query}` : ""}`;
}

export function coverUrl(id: string, small = true): string {
  return `${BASE}/api/t/${encodeURIComponent(id)}/cover${small ? "?w=sm" : ""}`;
}

export function upstreamBase(): string {
  return BASE;
}
