import { catalogCache } from "./cache";
import { catalogCounts, getTemplate } from "./repo";
import { queueStats } from "./resolver";
import { analyticsSnapshot } from "./analytics";
import { idempotencyStats } from "./idempotency";

export interface HealthReport {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  checks: Record<string, { ok: boolean; detail?: string }>;
  subsystems: Record<string, unknown>;
}

export function healthReport(): HealthReport {
  const memory = process.memoryUsage();
  const checks: HealthReport["checks"] = {};

  checks.catalog = catalogCounts.all > 0
    ? { ok: true, detail: `${catalogCounts.all} templates indexed` }
    : { ok: false, detail: "catalog empty" };

  const sample = getTemplate("1");
  checks.lookup = sample ? { ok: true, detail: `id=1 ${sample.recipe}` } : { ok: false, detail: "lookup failed" };

  checks.heap = memory.heapUsed < 900 * 1024 * 1024
    ? { ok: true, detail: `${Math.round(memory.heapUsed / 1024 / 1024)} MB heap` }
    : { ok: false, detail: "heap pressure" };

  const queue = queueStats();
  checks.queue = queue.depth < 190 ? { ok: true, detail: `depth ${queue.depth}` } : { ok: false, detail: "queue saturated" };

  const status = Object.values(checks).every((check) => check.ok) ? "ok" : "degraded";
  return {
    status,
    uptimeSeconds: Math.round(process.uptime()),
    checks,
    subsystems: {
      cache: catalogCache.stats(),
      idempotency: idempotencyStats(),
      queue,
      analytics: analyticsSnapshot(),
      runtime: process.env.VERCEL_REGION ?? process.env.AWS_REGION ?? "local",
    },
  };
}
