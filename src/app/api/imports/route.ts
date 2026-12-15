import { z } from "zod";
import { HttpError, json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { withIdempotency } from "@/lib/server/idempotency";
import { upstreamJson } from "@/lib/server/upstream";
import type { ImportJob } from "@/lib/types";

export const runtime = "nodejs";

const bodySchema = z.object({
  url: z.string().url().max(2048),
  source_post: z.string().max(2048).optional(),
});

/**
 * Starts an import on the source service. The idempotency key is ours: a client
 * retry must not queue a second resolve on their side either.
 */
export const POST = route(
  async (request, ctx) => {
    const body = await readJson(request, bodySchema);
    const key = request.headers.get("idempotency-key");
    const result = await withIdempotency(key, "imports", ctx.ip, async () => {
      const job = await upstreamJson<ImportJob>("/api/imports", {
        method: "POST",
        body: body.source_post ? { url: body.url, source_post: body.source_post } : { url: body.url },
        timeoutMs: 12_000,
        attempts: 1,
      });
      return { status: 202, body: { job } };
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
