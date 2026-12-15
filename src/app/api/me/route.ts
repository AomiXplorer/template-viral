import { json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { currentSession } from "@/lib/server/session";

export const runtime = "nodejs";

export const GET = route(
  async () => {
    const session = await currentSession();
    return json(
      {
        user: session ? { id: session.sub, name: session.name ?? null, hasAvatar: false } : null,
        isAdmin: Boolean(session?.admin),
        canUsePro: Boolean(session?.admin),
      },
      { headers: { "cache-control": "no-store" } },
    );
  },
  { limit: { name: "me", limit: 120, windowMs: 60_000 } },
);
