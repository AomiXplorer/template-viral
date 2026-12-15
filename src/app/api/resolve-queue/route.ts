import { json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { upstreamJson } from "@/lib/server/upstream";

export const runtime = "nodejs";

/** Passes through the source's queue snapshot for a resolve key. */
export const GET = route(
  async (request) => {
    const params = new URL(request.url).searchParams.toString();
    const snapshot = await upstreamJson<Record<string, unknown>>(`/api/resolve-queue${params ? `?${params}` : ""}`, {
      ttl: 0,
      timeoutMs: 8000,
      fallback: null,
    });
    return json({ queue: snapshot }, { headers: { "cache-control": "no-store" } });
  },
  { limit: { name: "resolve-queue", limit: 240, windowMs: 60_000 } },
);
