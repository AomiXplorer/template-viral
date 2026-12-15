/**
 * Public media URLs for the template source. Client-safe: only reads a
 * NEXT_PUBLIC value, so cards and players can import it without pulling the
 * server layer into the browser bundle.
 */
const BASE = (process.env.NEXT_PUBLIC_UPSTREAM_BASE ?? "https://templateviral.web.id").replace(/\/$/, "");

export function previewUrl(
  template: { id: string; preview_v?: string; preview_av1?: boolean },
  av1 = false,
): string {
  const params = new URLSearchParams();
  if (template.preview_v) params.set("v", template.preview_v);
  // Only ask for AV1 when the browser says it can decode it: an unsupported
  // source makes the element report "no supported sources" and nothing plays.
  if (av1 && template.preview_av1) params.set("codec", "av1");
  const query = params.toString();
  return `${BASE}/api/t/${encodeURIComponent(template.id)}/preview${query ? `?${query}` : ""}`;
}

let av1Support: boolean | null = null;

/** Cached AV1 capability probe; runs at most once per page load. */
export function supportsAv1(): boolean {
  if (av1Support !== null) return av1Support;
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("video");
    av1Support = probe.canPlayType('video/mp4; codecs="av01.0.05M.08"') !== "";
  } catch {
    av1Support = false;
  }
  return av1Support;
}

export function coverUrl(id: string, small = true): string {
  return `${BASE}/api/t/${encodeURIComponent(id)}/cover${small ? "?w=sm" : ""}`;
}

export function upstreamBase(): string {
  return BASE;
}
