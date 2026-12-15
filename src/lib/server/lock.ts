/**
 * Keyed async mutex. JavaScript is single threaded, but a read-modify-write that
 * spans an `await` is not atomic: two requests can both read the same version and
 * both write, losing one update. Everything that mutates shared state takes this
 * lock first, which makes the critical section a real critical section.
 */
const chains = new Map<string, Promise<unknown>>();

export async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => gate);
  chains.set(key, chained);
  await previous.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (chains.get(key) === chained) chains.delete(key);
  }
}

/** A counting semaphore: caps concurrent work so a burst cannot exhaust sockets or CPU. */
export class Semaphore {
  private active = 0;
  private queue: Array<() => void> = [];
  constructor(private readonly max: number) {}

  async acquire(): Promise<() => void> {
    if (this.active < this.max) {
      this.active += 1;
      return () => this.release();
    }
    await new Promise<void>((resolve) => this.queue.push(resolve));
    this.active += 1;
    return () => this.release();
  }

  private release() {
    this.active -= 1;
    const next = this.queue.shift();
    if (next) next();
  }

  get stats() {
    return { active: this.active, queued: this.queue.length, max: this.max };
  }
}
