import { z } from "zod";
import { HttpError, json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { detectSource, enqueueImport, matchTemplate } from "@/lib/server/resolver";

export const runtime = "nodejs";

const bodySchema = z.object({ url: z.string().url().max(2048) });

export const POST = route(
  async (request) => {
    const body = await readJson(request, bodySchema);
    if (detectSource(body.url) === "unknown") {
      throw new HttpError(422, "unsupported_source", "Paste a TikTok, YouTube, CapCut or Alight Motion link.");
    }
    const { job } = await enqueueImport(body.url);
    return json({ job, preview: { templateId: matchTemplate(body.url) } }, { status: 202 });
  },
  {
    limit: { name: "resolve", limit: 20, windowMs: 60_000 },
    burst: { name: "resolve-burst", limit: 3, windowMs: 10_000 },
  },
);
