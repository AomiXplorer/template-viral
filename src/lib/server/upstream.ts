/**
 * The upstream client. Every read of templateviral.web.id goes through here, so
 * timeouts, retries, caching and the circuit breaker are in one place and no
 * route can bypass them.
 *
 * The source is a third party: it can be slow, rate limited or down. That is why
 * nothing here fails hard on the first error, and why a broken upstream degrades
 * to a cached or empty response instead of a 500 storm.
 */
import { LruCache } from "./cache";
import { HttpError } from "./http";
import { env } from "./env";
import { logger } from "./logger";
import { retry, withTimeout } from "./retry";

export const UPSTREAM = env.UPSTREAM_BASE.replace(/\/$/, "");

const responseCache = new LruCache<unknown>(500, 10 * 60_000);

interface BreakerState {
  failures: number;
  openUntil: number;
}

const breaker: BreakerState = { failures: 0, openUntil: 0 };
const FAILURE_THRESHOLD = 6;
const OPEN_MS = 15_000;

export function upstreamState() {
  return {
    base: UPSTREAM,
    cache: responseCache.stats(),
    breaker: {
      failures: breaker.failures,
      open: breaker.openUntil > Date.now(),
      opensInMs: Math.max(0, breaker.openUntil - Date.now()),
    },
  };
}

function recordSuccess() {
  breaker.failures = 0;
  breaker.openUntil = 0;
}

function recordFailure() {
  breaker.failures += 1;
  if (breaker.failures >= FAILURE_THRESHOLD) {
    breaker.openUntil = Date.now() + OPEN_MS;
    breaker.failures = 0;
    logger.warn("upstream.breaker_open", { forMs: OPEN_MS });
  }
}

export interface UpstreamOptions {
  /** Milliseconds the response may be reused from cache. */
  ttl?: number;
  /** Hard deadline for the whole call including retries. */
  timeoutMs?: number;
  attempts?: number;
  /** Return this instead of throwing when the upstream is unavailable. */
  fallback?: unknown;
  headers?: Record<string, string>;
  body?: unknown;
  method?: "GET" | "POST";
  signal?: AbortSignal;
}

const UA = "TemplateViralMirror/1.0 (+https://template-viral.vercel.app)";

/** JSON call with cache, retry, timeout and breaker. */
export async function upstreamJson<T>(path: string, options: UpstreamOptions = {}): Promise<T> {
  const { ttl = 30_000, timeoutMs = 6000, attempts = 2, fallback, method = "GET", body, headers, signal } = options;
  const cacheKey = method === "GET" ? `${path}|${headers?.accept ?? ""}` : null;
  if (cacheKey) {
    const hit = responseCache.get(cacheKey);
    if (hit !== undefined) return hit as T;
  }
  if (breaker.openUntil > Date.now()) {
    if (fallback !== undefined) return fallback as T;
    throw new HttpError(503, "upstream_unavailable", "The template source is busy. Try again shortly.", undefined, {
      "Retry-After": "5",
    });
  }

  try {
    const payload = await withTimeout(
      retry(
        async () => {
          const response = await fetch(`${UPSTREAM}${path}`, {
            method,
            headers: {
              accept: "application/json",
              "user-agent": UA,
              ...(body ? { "content-type": "application/json" } : {}),
              ...headers,
            },
            body: body ? JSON.stringify(body) : undefined,
            signal,
            cache: "no-store",
          });
          if (response.status === 429) {
            throw new HttpError(503, "upstream_busy", "The template source is rate limiting. Try again shortly.", undefined, {
              "Retry-After": "5",
            });
          }
          if (response.status >= 500) throw new HttpError(502, "upstream_error", "The template source failed.");
          const text = await response.text();
          if (!response.ok) {
            // 4xx is the caller's fault (bad link, missing id): surface it as-is.
            let message = "That request was rejected by the template source.";
            try {
              const parsed = JSON.parse(text) as { error?: string };
              if (parsed.error) message = parsed.error;
            } catch {
              /* keep default */
            }
            throw new HttpError(response.status, "upstream_rejected", message);
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new HttpError(502, "upstream_error", "The template source returned an unreadable response.");
          }
        },
        { attempts, baseMs: 120, maxMs: 900, deadline: Date.now() + timeoutMs },
      ),
      timeoutMs,
      "upstream.json",
    );
    recordSuccess();
    if (cacheKey) responseCache.set(cacheKey, payload, ttl);
    return payload;
  } catch (error) {
    if (error instanceof HttpError && error.status < 500) throw error;
    recordFailure();
    logger.warn("upstream.failed", { path, error: (error as Error).message });
    if (fallback !== undefined) return fallback as T;
    throw error instanceof HttpError
      ? error
      : new HttpError(503, "upstream_unavailable", "The template source did not answer. Try again shortly.", undefined, {
          "Retry-After": "5",
        });
  }
}

/** Streaming proxy for binary responses (previews, covers, avatars). */
export async function upstreamStream(
  path: string,
  options: { method?: "GET" | "POST"; range?: string | null; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<Response> {
  const { method = "GET", range, signal, timeoutMs = 15_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    const response = await fetch(`${UPSTREAM}${path}`, {
      method,
      headers: { "user-agent": UA, accept: "*/*", ...(range ? { range } : {}) },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok && response.status !== 206) {
      recordFailure();
      throw new HttpError(response.status === 404 ? 404 : 502, "upstream_error", "That media is not available.");
    }
    recordSuccess();
    return response;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    recordFailure();
    throw new HttpError(504, "upstream_timeout", "The template source did not finish sending that file.");
  } finally {
    clearTimeout(timer);
  }
}
