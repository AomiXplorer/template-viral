import { json } from "@/lib/server/http";
import { healthReport } from "@/lib/server/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const report = await healthReport();
  return json(report, {
    status: report.status === "ok" ? 200 : 503,
    headers: { "cache-control": "no-store", "x-health": report.status },
  });
}
