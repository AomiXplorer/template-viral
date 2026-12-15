import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "./env";
import { logger } from "./logger";

export interface ProblemBody {
  error: string;
  message: string;
  requestId: string;
  details?: unknown;
}

export function requestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `req_${Math.random().toString(36).slice(2)}`;
}

export function json<T>(body: T, init: ResponseInit & { cacheSeconds?: number; swr?: number; etag?: string } = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-content-type-options", "nosniff");
  if (init.cacheSeconds !== undefined) {
    const swr = init.swr ?? Math.round(init.cacheSeconds * 5);
    headers.set(
      "cache-control",
      `public, max-age=0, s-maxage=${init.cacheSeconds}, stale-while-revalidate=${swr}`,
    );
  } else if (!headers.has("cache-control")) {
    headers.set("cache-control", "no-store");
  }
  if (init.etag) headers.set("etag", init.etag);
  return NextResponse.json(body, { ...init, headers });
}

export function problem(status: number, error: string, message: string, details?: unknown, headers?: HeadersInit) {
  const body: ProblemBody = { error, message, requestId: requestId(), ...(details ? { details } : {}) };
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store", "content-type": "application/problem+json", ...(headers as Record<string, string>) },
  });
}

/** ETag from a stable serialisation, so conditional GETs short-circuit at the edge. */
export function weakEtag(value: unknown): string {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `W/"${(hash >>> 0).toString(36)}-${text.length.toString(36)}"`;
}

export function ifNoneMatch(request: Request, etag: string): boolean {
  const header = request.headers.get("if-none-match");
  if (!header) return false;
  return header.split(",").some((part) => part.trim() === etag);
}

const MAX_BODY_BYTES = 64 * 1024;

/** Reads a JSON body with a hard size cap and a schema, or throws a typed error. */
export async function readJson<S extends z.ZodTypeAny>(request: Request, schema: S): Promise<z.infer<S>> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, "payload_too_large", "Request body exceeds 64 KB.");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "payload_too_large", "Request body exceeds 64 KB.");
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    throw new HttpError(400, "invalid_json", "Request body is not valid JSON.");
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new HttpError(422, "validation_failed", "Request body failed validation.", result.error.flatten());
  }
  return result.data;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** Single place that turns any thrown value into a problem response. */
export function toProblem(error: unknown, id: string): NextResponse {
  if (error instanceof HttpError) {
    return NextResponse.json(
      { error: error.code, message: error.message, requestId: id, ...(error.details ? { details: error.details } : {}) },
      { status: error.status, headers: { "cache-control": "no-store", "content-type": "application/problem+json", ...(error.headers ?? {}) } },
    );
  }
  logger.error("unhandled_error", { requestId: id, error });
  return NextResponse.json(
    { error: "internal_error", message: "Something went wrong on our side.", requestId: id },
    { status: 500, headers: { "cache-control": "no-store", "content-type": "application/problem+json" } },
  );
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = env.allowedOrigins;
  const permit = origin && (allowed.includes("*") || allowed.includes(origin)) ? origin : null;
  if (!permit) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": permit,
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "content-type,idempotency-key,if-none-match",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
