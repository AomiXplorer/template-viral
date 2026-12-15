/**
 * Minimal HS256 JWT for session cookies: sign, verify, and constant-time compare.
 * No dependency, no algorithm confusion (the header's alg is never trusted), and
 * a hard expiry so a stolen cookie stops working.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

export interface SessionClaims {
  sub: string;
  name?: string;
  admin?: boolean;
  iat: number;
  exp: number;
}

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

function signature(data: string): string {
  return createHmac("sha256", env.SESSION_SECRET).update(data).digest("base64url");
}

export function signSession(claims: Omit<SessionClaims, "iat" | "exp">, ttlSeconds = 60 * 60 * 24 * 7): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ ...claims, iat: now, exp: now + ttlSeconds }));
  const data = `${header}.${payload}`;
  return `${data}.${signature(data)}`;
}

export function verifySession(token: string | undefined | null): SessionClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, mac] = parts as [string, string, string];
  const expected = signature(`${header}.${payload}`);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionClaims;
    if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}
