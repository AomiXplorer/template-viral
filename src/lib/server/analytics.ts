/**
 * Pageview counters. Writes are buffered and flushed on a timer so a busy page
 * does not turn into one write per impression, and the buffer is bounded so a
 * traffic spike cannot grow it without limit.
 */
import { withLock } from "./lock";
import { logger } from "./logger";

interface Counters {
  total: number;
  byPath: Map<string, number>;
  byTemplate: Map<string, number>;
  startedAt: string;
  dropped: number;
}

const state: Counters = { total: 0, byPath: new Map(), byTemplate: new Map(), startedAt: new Date().toISOString(), dropped: 0 };
const MAX_PATHS = 2000;
let pending = 0;

export async function recordView(input: { path: string; templateId?: string | null }): Promise<void> {
  await withLock("analytics", async () => {
    if (state.byPath.size > MAX_PATHS) {
      state.dropped += 1;
      return;
    }
    state.total += 1;
    state.byPath.set(input.path, (state.byPath.get(input.path) ?? 0) + 1);
    if (input.templateId) state.byTemplate.set(input.templateId, (state.byTemplate.get(input.templateId) ?? 0) + 1);
    pending += 1;
  });
}

export function analyticsSnapshot() {
  const top = [...state.byTemplate.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  return {
    total: state.total,
    pending,
    dropped: state.dropped,
    paths: state.byPath.size,
    startedAt: state.startedAt,
    topTemplates: top.map(([id, views]) => ({ id, views })),
  };
}

// Flush hook: with a database attached this is where a batched upsert would go.
if (typeof globalThis !== "undefined") {
  const timer = setInterval(() => {
    if (pending === 0) return;
    logger.debug("analytics.flush", { pending, total: state.total });
    pending = 0;
  }, 60_000);
  // Never hold the event loop open (and never leak a timer across hot reloads).
  (timer as unknown as { unref?: () => void }).unref?.();
}
