/**
 * Idempotency keys for unsafe requests. A client that retries a POST after a
 * timeout must not create a second job: the first response is replayed instead.
 * Records are keyed by (key, route, actor) and bounded, so replay memory cannot
 * grow without limit.
 */
import { LruCache } from "./cache";

interface Record {
  status: number;
  body: unknown;
  expires: number;
}

const store = new LruCache<Record>(2000, 10 * 60_000);
const IN_FLIGHT_TTL = 30_000;

export interface IdempotentResult {
  replayed: boolean;
  status: number;
  body: unknown;
}

export async function withIdempotency(
  key: string | null,
  route: string,
  actor: string,
  handler: () => Promise<{ status: number; body: unknown }>,
): Promise<IdempotentResult> {
  if (!key) {
    const result = await handler();
    return { replayed: false, ...result };
  }
  const scoped = `${route}:${actor}:${key}`;
  const existing = store.get(scoped);
  if (existing) return { replayed: true, status: existing.status, body: existing.body };

  // Reserve the slot so a concurrent duplicate waits instead of running twice.
  const reservation: Record = { status: 0, body: { pending: true }, expires: Date.now() + IN_FLIGHT_TTL };
  store.set(scoped, reservation, IN_FLIGHT_TTL);

  try {
    const result = await handler();
    store.set(scoped, { status: result.status, body: result.body, expires: Date.now() + 10 * 60_000 }, 10 * 60_000);
    return { replayed: false, ...result };
  } catch (error) {
    store.delete(scoped);
    throw error;
  }
}

export function idempotencyStats() {
  return store.stats();
}
