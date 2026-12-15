import { HttpError, json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { upstreamJson } from "@/lib/server/upstream";

export const runtime = "nodejs";

export const GET = route(
  async (_request, ctx) => {
    const id = ctx.params.id;
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) throw new HttpError(404, "not_found", "That package does not exist.");
    const pkg = await upstreamJson<Record<string, unknown>>(`/api/packages/${encodeURIComponent(id)}`, {
      ttl: 120_000,
      timeoutMs: 7000,
    });
    return json(pkg, { cacheSeconds: 300, swr: 900 });
  },
  { limit: { name: "packages", limit: 120, windowMs: 60_000 } },
);
