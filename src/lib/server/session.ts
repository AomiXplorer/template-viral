import { cookies } from "next/headers";
import { env } from "./env";
import { signSession, verifySession, type SessionClaims } from "./jwt";

export const SESSION_COOKIE = "tv_session";

export async function currentSession(): Promise<SessionClaims | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export function sessionCookie(token: string): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (env.isProd) parts.push("Secure");
  return parts.join("; ");
}

export function clearedCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function createSession(sub: string, name?: string): string {
  return signSession({ sub, name, admin: false });
}

export function isAdminRequest(token: string | null): boolean {
  if (!token) return false;
  // Constant-time-ish comparison; the token is short-lived config, not a password hash.
  const a = Buffer.from(token);
  const b = Buffer.from(env.ADMIN_TOKEN);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}
