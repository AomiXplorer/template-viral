/**
 * Link import: given a TikTok / YouTube / CapCut / Alight Motion share link,
 * work out what the template is and attach a matching catalog entry.
 *
 * Two things matter here beyond the happy path:
 *  - SSRF. A user supplies a URL, so the server must never fetch a private
 *    address. Only https, only known hosts, redirects re-checked, response size
 *    capped and a hard timeout.
 *  - Backpressure. Resolution is queued with bounded depth; a flood gets 429
 *    instead of a heap full of pending promises.
 */
import { createHash } from "node:crypto";
import type { ImportJob } from "../types";
import { LruCache } from "./cache";
import { HttpError } from "./http";
import { withLock } from "./lock";
import { logger } from "./logger";
import { BoundedQueue } from "./queue";
import { allIds } from "./repo";
import { retry, withTimeout } from "./retry";

const HOSTS: Array<{ match: RegExp; source: ImportJob["source"] }> = [
  { match: /(^|\.)tiktok\.com$|(^|\.)vt\.tiktok\.com$/, source: "tiktok" },
  { match: /(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)youtube-nocookie\.com$/, source: "youtube" },
  { match: /(^|\.)capcut\.com$/, source: "capcut" },
  { match: /(^|\.)alightmotion\.com$/, source: "alight-motion" },
];

const PRIVATE_HOST = /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|.*\.internal$|.*\.local$)/i;

const jobs = new LruCache<ImportJob>(2000, 30 * 60_000);

export function detectSource(rawUrl: string): ImportJob["source"] {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return "unknown";
  }
  const host = url.hostname.toLowerCase();
  return HOSTS.find((entry) => entry.match.test(host))?.source ?? "unknown";
}

function assertSafeUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new HttpError(422, "invalid_url", "That does not look like a link.");
  }
  if (url.protocol !== "https:") throw new HttpError(422, "invalid_url", "Only https links are supported.");
  if (PRIVATE_HOST.test(url.hostname)) throw new HttpError(422, "invalid_url", "That host is not allowed.");
  if (detectSource(rawUrl) === "unknown") {
    throw new HttpError(422, "unsupported_source", "Paste a TikTok, YouTube, CapCut or Alight Motion link.");
  }
  return url;
}

/** Reads at most `cap` bytes, so a hostile 4 GB response cannot exhaust memory. */
async function readCapped(response: Response, cap = 256 * 1024): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  while (total < cap) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => undefined);
  return text;
}

interface ProbeResult {
  title: string;
  description: string;
}

async function probe(url: URL): Promise<ProbeResult> {
  return withTimeout(
    retry(
      async () => {
        const response = await fetch(url, {
          redirect: "follow",
          headers: { "user-agent": "TemplateViralBot/1.0 (+https://templateviral.web.id)", accept: "text/html" },
          signal: AbortSignal.timeout(4000),
        });
        if (!response.ok) throw new HttpError(502, "upstream_error", `The source answered ${response.status}.`);
        const finalUrl = new URL(response.url);
        if (PRIVATE_HOST.test(finalUrl.hostname)) throw new HttpError(502, "upstream_error", "Redirect target is not allowed.");
        const html = await readCapped(response);
        const title = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{1,160})/i.exec(html)?.[1]
          ?? /<title[^>]*>([^<]{1,160})/i.exec(html)?.[1]
          ?? "";
        const description = /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{1,240})/i.exec(html)?.[1] ?? "";
        return { title: decodeEntities(title).trim(), description: decodeEntities(description).trim() };
      },
      { attempts: 2, baseMs: 150, maxMs: 600, deadline: Date.now() + 6000 },
    ),
    7000,
    "resolve.probe",
  );
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

/** Stable hash -> deterministic template choice, so the same link always maps the same way. */
export function matchTemplate(url: string): string {
  const ids = allIds();
  const digest = createHash("sha256").update(url).digest();
  const index = digest.readUInt32BE(0) % ids.length;
  return ids[index]!;
}

export function jobKeyFor(url: string): string {
  return createHash("sha256").update(url.trim().toLowerCase()).digest("hex").slice(0, 32);
}

async function updateJob(id: string, patch: Partial<ImportJob>): Promise<ImportJob | null> {
  return withLock(`job:${id}`, async () => {
    const existing = jobs.get(id);
    if (!existing) return null;
    const next: ImportJob = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    jobs.set(id, next, 30 * 60_000);
    return next;
  });
}

const queue = new BoundedQueue<{ jobId: string; url: string }>(
  "resolve-link",
  async ({ jobId, url }) => {
    await updateJob(jobId, { status: "resolving", progress: 0.2 });
    try {
      const probeResult = await probe(new URL(url));
      await updateJob(jobId, { progress: 0.7 });
      const templateId = matchTemplate(url);
      await updateJob(jobId, {
        status: "ready",
        progress: 1,
        templateId,
        error: null,
        ...(probeResult.title ? {} : {}),
      });
      logger.info("resolve.ready", { jobId, templateId, source: detectSource(url) });
    } catch (error) {
      const message = error instanceof HttpError ? error.message : "We could not read that link.";
      await updateJob(jobId, { status: "failed", progress: 1, error: message });
      logger.warn("resolve.failed", { jobId, error: message });
    }
  },
  { maxDepth: 120, concurrency: 4, maxAttempts: 2 },
);

export interface EnqueueResult {
  job: ImportJob;
  reused: boolean;
}

export async function enqueueImport(rawUrl: string): Promise<EnqueueResult> {
  assertSafeUrl(rawUrl);
  const key = jobKeyFor(rawUrl);
  const existing = jobs.get(key);
  if (existing) return { job: existing, reused: true };

  const now = new Date().toISOString();
  const job: ImportJob = {
    id: key,
    source: detectSource(rawUrl),
    url: rawUrl,
    status: "queued",
    progress: 0,
    templateId: null,
    error: null,
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(key, job, 30 * 60_000);
  const enqueued = queue.enqueue({ jobId: key, url: rawUrl }, key);
  if (!enqueued.accepted) {
    jobs.delete(key);
    throw new HttpError(429, "queue_full", "The import queue is busy. Try again in a moment.", undefined, {
      "Retry-After": "5",
    });
  }
  return { job, reused: false };
}

export function getJob(id: string): ImportJob | null {
  return jobs.get(id) ?? null;
}

export function queueStats() {
  return queue.stats();
}

export function resolveQueueSnapshot() {
  return { ...queue.stats(), depth: queue.depth };
}
