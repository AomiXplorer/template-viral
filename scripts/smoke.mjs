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
  "/alight-motion/9-16", "/alight-motion/6-photos", "/capcut/9-16", "/capcut/3-photos",
  "/t/101", "/t/68", "/id", "/id/alight-motion", "/id/t/101", "/admin",
];
for (const path of html) {
  const response = await hit(path);
  if (!response) continue;
  const text = await response.text();
  if (!text.includes("<html")) fail.push(`${path} did not return HTML`);
  if (text.length < 2000) fail.push(`${path} html suspiciously small (${text.length})`);
}

// Catalog contract, straight through from the source.
const templates = await hit("/api/templates?limit=5");
let firstItem = null;
if (templates) {
  const body = await templates.json();
  if (!Array.isArray(body.items) || body.items.length !== 5) fail.push("templates: items shape");
  if (typeof body.next !== "string") fail.push("templates: next cursor missing");
  if (!body.counts || typeof body.counts.all !== "number") fail.push("templates: counts missing");
  const item = body.items[0];
  for (const field of ["id", "title", "app", "ratio", "width", "height", "duration_s", "slots", "preview_v"]) {
    if (item[field] === undefined) fail.push(`templates: missing field ${field}`);
  }
  firstItem = item;
  const next = await hit(`/api/templates?limit=5&next=${encodeURIComponent(body.next)}`);
  if (next) {
    const page2 = await next.json();
    if (!page2.items.length) fail.push("templates: cursor page empty");
    if (page2.items[0].id === item.id) fail.push("templates: cursor repeated first item");
  }
}

const filtered = await hit("/api/templates?app=capcut&limit=3");
if (filtered) {
  const body = await filtered.json();
  if (body.items.some((item) => item.app !== "capcut")) fail.push("templates: app filter leak");
}

const ratioFiltered = await hit("/api/templates?ratio=1:1&limit=3");
if (ratioFiltered) {
  const body = await ratioFiltered.json();
  if (body.items.some((item) => item.ratio !== "1:1")) fail.push("templates: ratio filter leak");
}

const invalid = await hit("/api/templates?limit=999", 422);
if (invalid) await invalid.text();
const badCursor = await hit("/api/templates?next=abc", 422);
if (badCursor) await badCursor.text();

if (firstItem) {
  const detail = await hit(`/api/t/${firstItem.id}`);
  if (detail) {
    const body = await detail.json();
    if (body.id !== firstItem.id) fail.push("detail: wrong id");
    if (!Array.isArray(body.related)) fail.push("detail: related missing");
    if (typeof body.slots !== "number") fail.push("detail: slots missing");
  }

  const cover = await hit(`/api/t/${firstItem.id}/cover`);
  if (cover) {
    const type = cover.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) fail.push(`cover: content-type ${type}`);
    await cover.arrayBuffer();
  }

  const preview = await hit(`/api/t/${firstItem.id}/preview`);
  if (preview) {
    const type = preview.headers.get("content-type") ?? "";
    if (!type.startsWith("video/")) fail.push(`preview: content-type ${type}`);
    const buffer = await preview.arrayBuffer();
    if (buffer.byteLength < 50_000) fail.push(`preview: too small (${buffer.byteLength})`);
  }

  // A range request should stream a partial body. The edge cache may answer with
  // the full 200 instead of a 206, which is still a correct, playable response.
  const ranged = await fetch(`${base}/api/t/${firstItem.id}/preview`, { headers: { range: "bytes=0-1023" } });
  if (ranged.status !== 206 && ranged.status !== 200) fail.push(`preview: range request returned ${ranged.status}`);
  await ranged.arrayBuffer();
}

await hit("/api/t/99999999", 404);
await hit("/api/health");
await hit("/api/me");
await hit("/api/avatar/abc");
await hit("/api/og/101");

// Link resolution against the real source.
const resolved = await hit("/api/resolve-link", 200, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }),
});
if (resolved) {
  const body = await resolved.json();
  if (!body.post || body.post.platform !== "youtube") fail.push("resolve-link: post shape");
  if (!Array.isArray(body.presets)) fail.push("resolve-link: presets missing");
}

// A TikTok post whose only preset is still pending: it must expose a real
// external link, and any catalog id it reports must be numeric. A project id
// used as a catalog id is exactly what produced a 404 before.
const tiktok = await hit("/api/resolve-link", 200, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ url: "https://vt.tiktok.com/ZSGPR3TK9/" }),
});
if (tiktok) {
  const body = await tiktok.json();
  if (!body.presets?.length) fail.push("resolve-link: tiktok preset missing");
  for (const preset of body.presets ?? []) {
    const existing = preset.existing_template;
    if (existing?.id && !/^\d+$/.test(String(existing.id))) fail.push("resolve-link: non-numeric catalog id");
    const hasExternal = Boolean(preset.link || preset.raw_url || preset.url);
    const openable = existing?.id && existing.status !== "pending";
    if (!openable && !hasExternal) fail.push("resolve-link: preset with nowhere to open");
  }
}

// A link the source rejects must pass its own message through, not a 500.
const rejected = await hit("/api/imports", 400, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ url: "https://example.com/not-a-template" }),
});
if (rejected) {
  const body = await rejected.json();
  if (!body.message) fail.push("imports: rejection message missing");
}

await hit("/api/pageviews", 202, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ path: "/t/101", templateId: "101" }),
});

// Conditional GET must short circuit.
const etagResponse = await fetch(`${base}/api/templates?limit=2`);
const etag = etagResponse.headers.get("etag");
if (!etag) fail.push("cache: no etag on templates");
else {
  const conditional = await fetch(`${base}/api/templates?limit=2`, { headers: { "if-none-match": etag } });
  if (conditional.status !== 304) fail.push(`cache: conditional GET returned ${conditional.status}`);
}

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
