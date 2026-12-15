import { HttpError } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { validId } from "@/lib/server/catalog";
import { upstreamStream } from "@/lib/server/upstream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(
  async (request, ctx) => {
    const id = ctx.params.id;
    if (!validId(id)) throw new HttpError(404, "not_found", "That template does not exist.");
    const size = new URL(request.url).searchParams.get("w") === "lg" ? "" : "?w=sm";
    const upstream = await upstreamStream(`/api/t/${encodeURIComponent(id)}/cover${size}`, { signal: request.signal });
    const headers = new Headers();
    headers.set("content-type", upstream.headers.get("content-type") ?? "image/jpeg");
    headers.set("cache-control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000");
    headers.set("x-content-type-options", "nosniff");
    return new Response(upstream.body, { headers });
  },
  { limit: { name: "cover", limit: 300, windowMs: 60_000 } },
);
