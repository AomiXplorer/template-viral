import { z } from "zod";
import { json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { recordView } from "@/lib/server/analytics";

export const runtime = "nodejs";

const bodySchema = z.object({
  path: z.string().max(512),
  templateId: z.string().max(16).nullish(),
  batch: z.array(z.object({ path: z.string().max(512), templateId: z.string().max(16).nullish() })).max(25).optional(),
});

export const POST = route(
  async (request) => {
    const body = await readJson(request, bodySchema);
    const events = body.batch ?? [{ path: body.path, templateId: body.templateId }];
    await Promise.all(events.map((event) => recordView({ path: event.path, templateId: event.templateId ?? null })));
    return json({ ok: true, recorded: events.length }, { status: 202 });
  },
  { limit: { name: "pageviews", limit: 600, windowMs: 60_000 } },
);
