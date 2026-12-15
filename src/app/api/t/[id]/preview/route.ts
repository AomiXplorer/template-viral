import { HttpError } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { validId } from "@/lib/server/catalog";
import { upstreamStream } from "@/lib/server/upstream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Streams the template's rendered MP4 through this domain so a download works
 * (browsers ignore `download` on a cross-origin URL) and so the file can be
 * cached at the edge. Range requests are forwarded, which is what makes seeking
 * and mobile playback work.
 */
export const GET = route(
  async (request, ctx) => {
    const id = ctx.params.id;
    if (!validId(id)) throw new HttpError(404, "not_found", "That template does not exist.");
    const download = new URL(request.url).searchParams.get("download") === "1";
    const upstream = await upstreamStream(`/api/t/${encodeURIComponent(id)}/preview`, {
      range: request.headers.get("range"),
      signal: request.signal,
    });

    const headers = new Headers();
    headers.set("content-type", upstream.headers.get("content-type") ?? "video/mp4");
    for (const key of ["content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    headers.set("cache-control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
    if (download) headers.set("content-disposition", `attachment; filename="template-${id}.mp4"`);
    headers.set("x-content-type-options", "nosniff");

    return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers });
  },
  { limit: { name: "preview", limit: 120, windowMs: 60_000 } },
);
