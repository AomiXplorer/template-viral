import { z } from "zod";
import { json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { upstreamJson } from "@/lib/server/upstream";

export const runtime = "nodejs";

const bodySchema = z.object({
  path: z.string().max(512),
  templateId: z.string().max(32).nullish(),
  batch: z.array(z.object({ path: z.string().max(512), templateId: z.string().max(32).nullish() })).max(25).optional(),
});

/** View counts are the source's own metric, so they are reported upstream. */
export const POST = route(
  async (request) => {
    const body = await readJson(request, bodySchema);
    const events = body.batch ?? [{ path: body.path, templateId: body.templateId }];
    await Promise.all(
      events.map((event) =>
        upstreamJson("/api/pageviews", {
          method: "POST",
          body: { page: event.path },
          timeoutMs: 4000,
          attempts: 1,
          fallback: null,
        }).catch(() => null),
      ),
    );
    return json({ ok: true, recorded: events.length }, { status: 202 });
  },
  { limit: { name: "pageviews", limit: 600, windowMs: 60_000 } },
);
