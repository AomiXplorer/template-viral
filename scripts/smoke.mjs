#!/usr/bin/env node
/** Hits every route and API on a running server and checks the response contract. */
const base = process.env.SMOKE_BASE ?? "http://127.0.0.1:3000";
const checks = [];
const fail = [];

async function hit(path, expect = 200, opts = {}) {
  const started = Date.now();
  try {
    const response = await fetch(`${base}${path}`, { redirect: "manual", ...opts });
    const ms = Date.now() - started;
    const ok = response.status === expect;
    checks.push({ path, status: response.status, expect, ms, ok });
    if (!ok) fail.push(`${path} -> ${response.status} (expected ${expect})`);
    return response;
  } catch (error) {
    checks.push({ path, status: 0, expect, ms: Date.now() - started, ok: false });
    fail.push(`${path} -> ${error.message}`);
    return null;
  }
}

const html = [
  "/", "/alight-motion", "/capcut", "/how-it-works", "/privacy", "/terms",
  "/alight-motion/9-16", "/alight-motion/6-photos", "/capcut/1-1", "/capcut/3-photos",
  "/t/1", "/t/37", "/p/1", "/id", "/id/alight-motion", "/id/t/1", "/admin",
];
for (const path of html) {
  const response = await hit(path);
  if (!response) continue;
  const text = await response.text();
  if (!text.includes("<html")) fail.push(`${path} did not return HTML`);
  if (text.length < 2000) fail.push(`${path} html suspiciously small (${text.length})`);
}

// API contracts
const templates = await hit("/api/templates?limit=5");
if (templates) {
  const body = await templates.json();
  if (!Array.isArray(body.items) || body.items.length !== 5) fail.push("templates: items shape");
  if (typeof body.next !== "string") fail.push("templates: next cursor missing");
  if (!body.counts || typeof body.counts.all !== "number") fail.push("templates: counts missing");
  if (!body.items[0].spec?.layers?.length) fail.push("templates: spec missing");
  const next = await hit(`/api/templates?limit=5&cursor=${encodeURIComponent(body.next)}`);
  if (next) {
    const page2 = await next.json();
    if (!page2.items.length) fail.push("templates: cursor page empty");
    if (page2.items[0].id === body.items[0].id) fail.push("templates: cursor repeated first item");
  }
}

const filtered = await hit("/api/templates?app=capcut&ratio=9:16&limit=3");
if (filtered) {
  const body = await filtered.json();
  if (body.items.some((item) => item.app !== "capcut" || item.ratio !== "9:16")) fail.push("templates: filter leak");
}

const invalid = await hit("/api/templates?limit=999", 422);
if (invalid) await invalid.text();

const detail = await hit("/api/t/1");
if (detail) {
  const body = await detail.json();
  if (body.id !== "1" || !Array.isArray(body.related)) fail.push("detail: shape");
}
await hit("/api/t/99999", 404);
await hit("/api/packages/1");
await hit("/api/packages/999", 404);
await hit("/api/me");
await hit("/api/health");
await hit("/api/avatar/abc");
await hit("/api/og/1");
await hit("/api/auth/sign-in/social", 501, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ provider: "google" }),
});
await hit("/api/pageviews", 202, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ path: "/t/1", templateId: "1" }),
});
await hit("/api/imports", 422, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ url: "http://127.0.0.1/admin" }),
});
await hit("/api/imports", 422, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ url: "https://example.com/not-a-template" }),
});
await hit("/api/admin/templates/1", 403, { method: "PUT", headers: { "content-type": "application/json" }, body: "{}" });

// Idempotency: same key twice must return the same job.
const key = crypto.randomUUID();
const payload = JSON.stringify({ url: "https://www.tiktok.com/@creator/video/1234567890" });
const first = await hit("/api/imports", 202, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": key }, body: payload });
const second = await hit("/api/imports", 202, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": key }, body: payload });
if (first && second) {
  const a = await first.json();
  const b = await second.json();
  if (a.job?.id !== b.job?.id) fail.push("idempotency: different job ids");
  if (!second.headers.get("idempotent-replay")) fail.push("idempotency: replay header missing");
}

const queue = await hit("/api/resolve-queue");
if (queue) await queue.json();

// Conditional GET must short circuit.
const etagResponse = await fetch(`${base}/api/templates?limit=2`);
const etag = etagResponse.headers.get("etag");
if (!etag) fail.push("cache: no etag on templates");
else {
  const conditional = await fetch(`${base}/api/templates?limit=2`, { headers: { "if-none-match": etag } });
  if (conditional.status !== 304) fail.push(`cache: conditional GET returned ${conditional.status}`);
}

// Rate limit headers present.
const headers = await fetch(`${base}/api/templates?limit=1`);
if (!headers.headers.get("x-ratelimit-limit")) fail.push("rate limit: headers missing");

const slowest = [...checks].sort((a, b) => b.ms - a.ms).slice(0, 5);
console.log(`\n${checks.length - fail.length}/${checks.length} checks passed`);
console.log("slowest:", slowest.map((c) => `${c.path} ${c.ms}ms`).join(", "));
if (fail.length) {
  console.error("\nFAILURES:");
  for (const line of fail) console.error(` - ${line}`);
  process.exit(1);
}
console.log("smoke: all good");
