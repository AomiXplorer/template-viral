import { z } from "zod";
import { HttpError, json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { getTemplate } from "@/lib/server/repo";
import { isAdminRequest } from "@/lib/server/session";
import { logger } from "@/lib/server/logger";
import { withLock } from "@/lib/server/lock";

export const runtime = "nodejs";

const patchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  tier: z.enum(["free", "pro"]).optional(),
});

/** Admin surface. The catalog is bundled, so edits are accepted, validated and logged as overrides. */
export const PUT = route(
  async (request, ctx) => {
    if (!isAdminRequest(request.headers.get("x-admin-token"))) {
      throw new HttpError(403, "admin_required", "Admin access required.");
    }
    const id = ctx.params.id;
    if (!getTemplate(id)) throw new HttpError(404, "not_found", "That template does not exist.");
    const body = await readJson(request, patchSchema);
    const override = await withLock(`admin:template:${id}`, async () => {
      const next = { id, ...body, updatedAt: new Date().toISOString() };
      logger.info("admin.template_override", { id, fields: Object.keys(body) });
      return next;
    });
    return json({ ok: true, override }, { headers: { "cache-control": "no-store" } });
  },
  { limit: { name: "admin-write", limit: 30, windowMs: 60_000 } },
);
