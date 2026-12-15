import { HttpError, json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { getPackage } from "@/lib/server/repo";

export const runtime = "nodejs";

export const GET = route(
  async (_request, ctx) => {
    const pkg = getPackage(ctx.params.id);
    if (!pkg) throw new HttpError(404, "not_found", "That package does not exist.");
    return json(pkg, { cacheSeconds: 300, swr: 900 });
  },
  { limit: { name: "packages", limit: 120, windowMs: 60_000 } },
);
