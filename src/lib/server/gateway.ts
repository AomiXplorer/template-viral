/**
 * The API gateway: one pipeline every route goes through, in a fixed order.
 *
 *   request id -> CORS -> method -> rate limit -> handler -> error mapping
 *
 * Routes stay thin and none of them can forget a limit, a CORS check or an error
 * shape, because they never write those themselves.
 */
import { NextResponse } from "next/server";
import { HttpError, clientIp, corsHeaders, requestId, toProblem } from "./http";
import { rateLimit, rateLimitHeaders, type RateLimitOptions } from "./rate-limit";
import { logger } from "./logger";

export interface GatewayContext {
  requestId: string;
  ip: string;
  origin: string | null;
  params: Record<string, string>;
}

export interface GatewayOptions {
  limit: RateLimitOptions;
  /** Extra per-actor limit, e.g. a stricter bucket for expensive work. */
  burst?: RateLimitOptions;
}

type Handler = (request: Request, ctx: GatewayContext) => Promise<Response>;

export function route(handler: Handler, options: GatewayOptions) {
  // The context is typed as `unknown` so Next's generated RouteContext (which is
  // narrower for static routes) stays assignable to this signature.
  return async function handle(request: Request, context?: unknown): Promise<Response> {
    const id = requestId();
    const started = Date.now();
    const ip = clientIp(request);
    const origin = request.headers.get("origin");
    const cors = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new NextResponse(null, { status: 204, headers: { ...cors, "cache-control": "no-store" } });
    }

    try {
      const params = ((await (context as { params?: Promise<Record<string, string>> } | undefined)?.params) ?? {}) as Record<string, string>;
      const limited = await rateLimit(`${options.limit.name}:${ip}`, options.limit);
      if (!limited.allowed) {
        throw new HttpError(429, "rate_limited", "Too many requests. Slow down and retry.", undefined, {
          ...rateLimitHeaders(limited),
          ...cors,
        });
      }
      if (options.burst) {
        const burst = await rateLimit(`${options.burst.name}:${ip}`, options.burst);
        if (!burst.allowed) {
          throw new HttpError(429, "burst_limited", "That is too many requests at once.", undefined, {
            ...rateLimitHeaders(burst),
            ...cors,
          });
        }
      }

      const response = await handler(request, { requestId: id, ip, origin, params });
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries({ ...cors, ...rateLimitHeaders(limited) })) headers.set(key, value);
      headers.set("x-request-id", id);
      logger.info("api.request", { requestId: id, method: request.method, path: new URL(request.url).pathname, status: response.status, ms: Date.now() - started });
      return new NextResponse(response.body, { status: response.status, headers });
    } catch (error) {
      const response = toProblem(error, id);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      headers.set("x-request-id", id);
      logger.warn("api.error", {
        requestId: id,
        method: request.method,
        path: new URL(request.url).pathname,
        status: response.status,
        code: error instanceof HttpError ? error.code : "internal_error",
        ms: Date.now() - started,
      });
      return new NextResponse(response.body, { status: response.status, headers });
    }
  };
}
