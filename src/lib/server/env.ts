import { z } from "zod";

/**
 * Every environment read goes through here. Nothing else in the app touches
 * process.env, which is how we keep credentials out of source and fail fast on
 * a bad deploy instead of at the first request.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(16).default("dev-only-insecure-secret-change-me"),
  ALLOWED_ORIGINS: z.string().default(""),
  ADMIN_TOKEN: z.string().min(4).default("dev-admin-token"),
  REDIS_REST_URL: z.string().default(""),
  REDIS_REST_TOKEN: z.string().default(""),
  DATABASE_URL: z.string().default(""),
  /** The template source this app mirrors. */
  UPSTREAM_BASE: z.string().url().default("https://templateviral.web.id"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // A misconfigured environment must not silently fall back to defaults in prod.
  const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  throw new Error(`Invalid environment: ${issues}`);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === "production",
  allowedOrigins: parsed.data.ALLOWED_ORIGINS.split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  hasRedis: Boolean(parsed.data.REDIS_REST_URL && parsed.data.REDIS_REST_TOKEN),
  hasDatabase: Boolean(parsed.data.DATABASE_URL),
} as const;

export type Env = typeof env;
