import { HttpError, ifNoneMatch, json, weakEtag } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { getDetail } from "@/lib/server/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(
  async (request, ctx) => {
    const detail = await getDetail(ctx.params.id);
    if (!detail) throw new HttpError(404, "not_found", "That template does not exist.");
    const etag = weakEtag(detail);
    if (ifNoneMatch(request, etag)) return new Response(null, { status: 304, headers: { etag } });
    return json(detail, { cacheSeconds: 120, swr: 600, etag });
  },
  { limit: { name: "template-detail", limit: 300, windowMs: 60_000 } },
);
