import { z } from "zod";
import { json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { upstreamJson } from "@/lib/server/upstream";
import type { ResolveResult } from "@/lib/types";

export const runtime = "nodejs";

const bodySchema = z.object({
  url: z.string().url().max(2048),
  key: z.string().max(128).optional(),
});

/**
 * Resolves a pasted social link to the templates found in it. The scan is slow
 * on the source side (it reads the post and its comments), so it gets the
 * longest deadline in the app and a tight rate limit.
 */
export const POST = route(
  async (request) => {
    const body = await readJson(request, bodySchema);
    const result = await upstreamJson<ResolveResult>("/api/resolve-link", {
      method: "POST",
      body: body.key ? { url: body.url, key: body.key } : { url: body.url },
      timeoutMs: 25_000,
      attempts: 1,
      ttl: 0,
    });
    return json(result, { headers: { "cache-control": "no-store" } });
  },
  {
    limit: { name: "resolve", limit: 12, windowMs: 60_000 },
    burst: { name: "resolve-burst", limit: 3, windowMs: 15_000 },
  },
);
