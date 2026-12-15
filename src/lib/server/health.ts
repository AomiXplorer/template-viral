import { catalogCache } from "./cache";
import { getDetail, listTemplates } from "./catalog";
import { upstreamState } from "./upstream";

export interface HealthReport {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  checks: Record<string, { ok: boolean; detail?: string }>;
  subsystems: Record<string, unknown>;
}

/**
 * Deep check: it verifies the app is up *and* that it can still read the source
 * it mirrors. A mirror that cannot reach its source is degraded, not healthy,
 * even though every route still answers from cache.
 */
export async function healthReport(): Promise<HealthReport> {
  const memory = process.memoryUsage();
  const checks: HealthReport["checks"] = {};

  const started = Date.now();
  let upstreamOk = true;
  let upstreamDetail = "";
  try {
    const page = await listTemplates({ limit: 1 });
    upstreamOk = page.items.length > 0;
    upstreamDetail = `${page.counts.all} templates upstream · ${Date.now() - started}ms`;
  } catch (error) {
    upstreamOk = false;
    upstreamDetail = (error as Error).message;
  }
  checks.upstream = { ok: upstreamOk, detail: upstreamDetail };

  try {
    const detail = await getDetail("101");
    checks.detail = detail ? { ok: true, detail: `id=101 ${detail.slots} slots` } : { ok: false, detail: "no detail" };
  } catch {
    checks.detail = { ok: false, detail: "detail read failed" };
  }

  checks.heap =
    memory.heapUsed < 900 * 1024 * 1024
      ? { ok: true, detail: `${Math.round(memory.heapUsed / 1024 / 1024)} MB heap` }
      : { ok: false, detail: "heap pressure" };

  const status = Object.values(checks).every((check) => check.ok) ? "ok" : "degraded";
  return {
    status,
    uptimeSeconds: Math.round(process.uptime()),
    checks,
    subsystems: {
      cache: catalogCache.stats(),
      upstream: upstreamState(),
      runtime: process.env.VERCEL_REGION ?? process.env.AWS_REGION ?? "local",
    },
  };
}
