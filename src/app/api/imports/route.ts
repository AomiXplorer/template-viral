import { z } from "zod";
import { HttpError, clientIp, json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { withIdempotency } from "@/lib/server/idempotency";
import { enqueueImport } from "@/lib/server/resolver";

export const runtime = "nodejs";

const bodySchema = z.object({
  url: z.string().url().max(2048),
});

export const POST = route(
  async (request, ctx) => {
    const body = await readJson(request, bodySchema);
    const key = request.headers.get("idempotency-key");
    const result = await withIdempotency(key, "imports", ctx.ip, async () => {
      const { job, reused } = await enqueueImport(body.url);
      return { status: reused ? 200 : 202, body: { job, reused } };
    });
    if (result.status >= 400) throw new HttpError(result.status, "import_failed", "Could not start that import.");
    return json(result.body, {
      status: result.status,
      headers: result.replayed ? { "idempotent-replay": "true" } : undefined,
    });
  },
  {
    limit: { name: "imports", limit: 20, windowMs: 60_000 },
    burst: { name: "imports-burst", limit: 4, windowMs: 10_000 },
  },
);
