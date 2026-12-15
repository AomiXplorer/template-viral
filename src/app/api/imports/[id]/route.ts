import { HttpError, json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { upstreamJson } from "@/lib/server/upstream";
import type { ImportJob } from "@/lib/types";

export const runtime = "nodejs";

export const GET = route(
  async (_request, ctx) => {
    const id = ctx.params.id;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new HttpError(404, "not_found", "That import is unknown.");
    const job = await upstreamJson<ImportJob>(`/api/imports/${encodeURIComponent(id)}`, { ttl: 0, timeoutMs: 10_000 });
    return json({ job }, { headers: { "cache-control": "no-store" } });
  },
  { limit: { name: "import-poll", limit: 240, windowMs: 60_000 } },
);
