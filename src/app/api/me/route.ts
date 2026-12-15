import { json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { upstreamJson } from "@/lib/server/upstream";

export const runtime = "nodejs";

export const GET = route(
  async () => {
    const me = await upstreamJson<{ user: unknown; isAdmin: boolean; canUsePro: boolean }>("/api/me", {
      ttl: 30_000,
      timeoutMs: 5000,
      fallback: { user: null, isAdmin: false, canUsePro: false },
    });
    return json(me, { headers: { "cache-control": "no-store" } });
  },
  { limit: { name: "me", limit: 120, windowMs: 60_000 } },
);
