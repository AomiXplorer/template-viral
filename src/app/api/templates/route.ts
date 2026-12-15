import { z } from "zod";
import { HttpError, ifNoneMatch, json, weakEtag } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { listTemplates, parseNext } from "@/lib/server/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(48).default(24),
  next: z.string().max(12).optional(),
  app: z.enum(["alight-motion", "capcut"]).optional(),
  ratio: z.enum(["9:16", "1:1", "4:5", "16:9"]).optional(),
  slots: z.coerce.number().int().min(1).max(24).optional(),
  q: z.string().max(80).optional(),
});

export const GET = route(
  async (request) => {
    const url = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) {
      throw new HttpError(422, "validation_failed", "Invalid query parameters.", parsed.error.flatten());
    }
    const { next, ...rest } = parsed.data;
    const page = await listTemplates({ ...rest, next: parseNext(next) });
    const etag = weakEtag(page);
    if (ifNoneMatch(request, etag)) return new Response(null, { status: 304, headers: { etag } });
    return json(page, { cacheSeconds: 60, swr: 300, etag });
  },
  { limit: { name: "templates", limit: 240, windowMs: 60_000 } },
);
