import { json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { clearedCookie } from "@/lib/server/session";

export const runtime = "nodejs";

export const POST = route(
  async () => json({ ok: true }, { headers: { "set-cookie": clearedCookie() } }),
  { limit: { name: "signout", limit: 30, windowMs: 60_000 } },
);
