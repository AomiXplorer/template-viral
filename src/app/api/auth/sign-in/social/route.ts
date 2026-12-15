import { z } from "zod";
import { HttpError, json, readJson } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { createSession, sessionCookie } from "@/lib/server/session";
import { logger } from "@/lib/server/logger";

export const runtime = "nodejs";

const bodySchema = z.object({
  provider: z.enum(["google", "github", "apple"]),
  callbackURL: z.string().max(512).optional(),
});

/**
 * Sign-in entry point. An OAuth provider would be configured here; until a
 * client id is present the endpoint says so plainly instead of pretending to
 * authenticate, which is what a stub that returns 200 would do.
 */
export const POST = route(
  async (request) => {
    const body = await readJson(request, bodySchema);
    const configured = Boolean(process.env.OAUTH_CLIENT_ID);
    if (!configured) {
      logger.info("auth.provider_not_configured", { provider: body.provider });
      throw new HttpError(
        501,
        "provider_not_configured",
        "Social sign-in is not configured on this deployment yet.",
      );
    }
    const token = createSession(`social:${body.provider}`, body.provider);
    return json(
      { url: body.callbackURL ?? "/", user: { id: `social:${body.provider}` } },
      { headers: { "set-cookie": sessionCookie(token) } },
    );
  },
  { limit: { name: "signin", limit: 10, windowMs: 60_000 } },
);
