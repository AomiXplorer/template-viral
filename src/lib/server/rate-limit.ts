/**
 * Token bucket rate limiting, per bucket key. In-process by default; when a
 * Redis REST endpoint is configured the same interface talks to it so the limit
 * is shared across every serverless instance instead of per lambda.
 *
 * Buckets are stored in a bounded map that is swept on write, so a scan with a
 * million distinct IPs cannot leak memory.
 */
import { env } from "./env";
import { logger } from "./logger";

export interface RateLimitOptions {
  /** Bucket namespace, e.g. "templates" or "resolve". */
  name: string;
  /** Requests allowed per window. */
  limit: number;
  /** Window length in ms. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAt: number;
  retryAfter: number;
}

interface Bucket {
  tokens: number;
  updated: number;
}

const MAX_BUCKETS = 20_000;
const buckets = new Map<string, Bucket>();

function sweep(now: number, windowMs: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (now - bucket.updated > windowMs * 2) buckets.delete(key);
  }
}

function memoryLimit(key: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  sweep(now, opts.windowMs);
  const refillRate = opts.limit / opts.windowMs;
  const existing = buckets.get(key);
  const bucket = existing ?? { tokens: opts.limit, updated: now };
  const refilled = Math.min(opts.limit, bucket.tokens + (now - bucket.updated) * refillRate);
  const allowed = refilled >= 1;
  const tokens = allowed ? refilled - 1 : refilled;
  buckets.set(key, { tokens, updated: now });
  const missing = allowed ? 0 : Math.ceil((1 - tokens) / refillRate);
  return {
    allowed,
    remaining: Math.floor(tokens),
    limit: opts.limit,
    resetAt: now + Math.ceil((opts.limit - tokens) / refillRate),
    retryAfter: Math.ceil(missing / 1000),
  };
}

async function redisLimit(key: string, opts: RateLimitOptions): Promise<RateLimitResult | null> {
  if (!env.hasRedis) return null;
  const windowSec = Math.ceil(opts.windowMs / 1000);
  try {
    const res = await fetch(`${env.REDIS_REST_URL}/pipeline`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.REDIS_REST_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify([
        ["INCR", `rl:${opts.name}:${key}`],
        ["EXPIRE", `rl:${opts.name}:${key}`, String(windowSec), "NX"],
        ["TTL", `rl:${opts.name}:${key}`],
      ]),
      signal: AbortSignal.timeout(1200),
    });
    if (!res.ok) throw new Error(`redis ${res.status}`);
    const data = (await res.json()) as Array<{ result: number }>;
    const count = Number(data[0]?.result ?? 0);
    const ttl = Math.max(1, Number(data[2]?.result ?? windowSec));
    return {
      allowed: count <= opts.limit,
      remaining: Math.max(0, opts.limit - count),
      limit: opts.limit,
      resetAt: Date.now() + ttl * 1000,
      retryAfter: ttl,
    };
  } catch (error) {
    // Fail open on a cache outage: availability beats a perfect counter.
    logger.warn("rate_limit.redis_unavailable", { error: (error as Error).message });
    return null;
  }
}

export async function rateLimit(key: string, opts: RateLimitOptions): Promise<RateLimitResult> {
  const remote = await redisLimit(key, opts);
  return remote ?? memoryLimit(key, opts);
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    ...(result.allowed ? {} : { "Retry-After": String(Math.max(1, result.retryAfter)) }),
  };
}
