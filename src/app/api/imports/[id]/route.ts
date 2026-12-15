import { HttpError, json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { getJob } from "@/lib/server/resolver";

export const runtime = "nodejs";

export const GET = route(
  async (_request, ctx) => {
    const job = getJob(ctx.params.id);
    if (!job) throw new HttpError(404, "not_found", "That import is unknown or expired.");
    return json({ job }, { headers: { "cache-control": "no-store" } });
  },
  { limit: { name: "import-poll", limit: 240, windowMs: 60_000 } },
);
