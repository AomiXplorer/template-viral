/**
 * A bounded in-process job queue with backpressure, retries and a dead letter
 * list. In-process because a Vercel function has no durable worker: the same
 * interface is implemented by a Redis or SQS driver when REDIS_REST_URL is set,
 * and callers never change.
 *
 * Backpressure is deliberate: past `maxDepth` the producer gets a 429 instead of
 * growing the heap until the function is killed.
 */
import { logger } from "./logger";
import { Semaphore } from "./lock";

export type JobHandler<T> = (payload: T) => Promise<void>;

interface QueuedJob<T> {
  id: string;
  payload: T;
  attempts: number;
  enqueuedAt: number;
}

export class BoundedQueue<T> {
  private items: QueuedJob<T>[] = [];
  private running = false;
  private readonly gate: Semaphore;
  private dead: Array<{ id: string; error: string; at: number }> = [];
  private processed = 0;
  private failed = 0;

  constructor(
    private readonly name: string,
    private readonly handler: JobHandler<T>,
    private readonly options: { maxDepth?: number; concurrency?: number; maxAttempts?: number } = {},
  ) {
    this.gate = new Semaphore(options.concurrency ?? 2);
  }

  get depth() {
    return this.items.length;
  }

  stats() {
    return {
      name: this.name,
      depth: this.items.length,
      processed: this.processed,
      failed: this.failed,
      dead: this.dead.length,
      ...this.gate.stats,
    };
  }

  enqueue(payload: T, id = globalThis.crypto.randomUUID()): { accepted: boolean; id: string; depth: number } {
    const maxDepth = this.options.maxDepth ?? 200;
    if (this.items.length >= maxDepth) {
      logger.warn("queue.rejected", { queue: this.name, depth: this.items.length });
      return { accepted: false, id, depth: this.items.length };
    }
    this.items.push({ id, payload, attempts: 0, enqueuedAt: Date.now() });
    void this.drain();
    return { accepted: true, id, depth: this.items.length };
  }

  private async drain() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.items.length > 0) {
        const job = this.items.shift()!;
        const release = await this.gate.acquire();
        void this.run(job).finally(release);
      }
    } finally {
      this.running = false;
    }
  }

  private async run(job: QueuedJob<T>) {
    const maxAttempts = this.options.maxAttempts ?? 3;
    job.attempts += 1;
    try {
      await this.handler(job.payload);
      this.processed += 1;
    } catch (error) {
      const message = (error as Error).message;
      if (job.attempts < maxAttempts) {
        const delay = Math.round(Math.random() * 200 * 2 ** job.attempts);
        setTimeout(() => {
          this.items.push(job);
          void this.drain();
        }, delay);
        logger.warn("queue.retry", { queue: this.name, job: job.id, attempt: job.attempts, delay });
      } else {
        this.failed += 1;
        this.dead.push({ id: job.id, error: message, at: Date.now() });
        if (this.dead.length > 100) this.dead.shift();
        logger.error("queue.dead_letter", { queue: this.name, job: job.id, error: message });
      }
    }
  }
}
