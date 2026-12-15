import { z } from "zod";
import { HttpError, ifNoneMatch, json, weakEtag } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { listTemplates } from "@/lib/server/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(48).default(24),
  cursor: z.string().max(200).optional(),
  app: z.enum(["alight-motion", "capcut"]).optional(),
  ratio: z.enum(["9:16", "1:1", "4:5", "16:9"]).optional(),
  slots: z.coerce.number().int().min(1).max(12).optional(),
  tier: z.enum(["free", "pro"]).optional(),
  ai: z.enum(["true", "false"]).optional(),
  q: z.string().max(80).optional(),
  sort: z.enum(["newest", "oldest", "views", "duration", "slots", "title"]).default("newest"),
});

export const GET = route(
  async (request) => {
    const url = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) {
      throw new HttpError(422, "validation_failed", "Invalid query parameters.", parsed.error.flatten());
    }
    const { ai, ...rest } = parsed.data;
    const page = listTemplates({ ...rest, ...(ai ? { ai: ai === "true" } : {}) });
    const etag = weakEtag(page);
    if (ifNoneMatch(request, etag)) return new Response(null, { status: 304, headers: { etag } });
    return json(page, { cacheSeconds: 60, swr: 300, etag });
  },
  { limit: { name: "templates", limit: 240, windowMs: 60_000 } },
);
