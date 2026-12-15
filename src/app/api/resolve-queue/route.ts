import { json } from "@/lib/server/http";
import { route } from "@/lib/server/gateway";
import { getJob, resolveQueueSnapshot } from "@/lib/server/resolver";

export const runtime = "nodejs";

/** Bounded long-poll: answers as soon as the job settles, never holds a lambda open. */
export const GET = route(
  async (request) => {
    const key = new URL(request.url).searchParams.get("key") ?? "";
    const deadline = Date.now() + 4000;
    let job = key ? getJob(key) : null;
    while (job && (job.status === "queued" || job.status === "resolving") && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      job = getJob(key);
    }
    return json({ job, queue: resolveQueueSnapshot() }, { headers: { "cache-control": "no-store" } });
  },
  { limit: { name: "resolve-queue", limit: 240, windowMs: 60_000 } },
);
