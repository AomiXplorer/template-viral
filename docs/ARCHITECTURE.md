# Architecture

## Shape

```
browser ── page ──────────────► React Server Components (catalog reads, SEO)
        └─ editor canvas ─────► lib/editor/render.ts ─► canvas / WebCodecs
        └─ fetch /api/* ──────► lib/server/gateway.ts ─► handler ─► lib/server/repo.ts
```

One page tree serves both locales. `src/middleware.ts` rewrites `/id/*` to `/*`
and tags the request with `x-locale`; `getLocale()` reads it, so no component
knows about routing.

## Layers

| Layer | Files | Responsibility |
| --- | --- | --- |
| Data contract | `src/lib/types.ts` | The template spec: layers, timings, palette, fx. |
| Catalog | `src/lib/server/repo.ts`, `data/templates.json` | Indexes built once per process; summaries, detail, related, packages, facets. |
| Query | `src/lib/server/query.ts` | Typed filter/sort/cursor. No string concatenation anywhere. |
| Gateway | `src/lib/server/gateway.ts` | request id → CORS → rate limit → handler → error mapping. |
| Primitives | `cache.ts`, `lock.ts`, `queue.ts`, `retry.ts`, `idempotency.ts`, `rate-limit.ts`, `logger.ts`, `env.ts` | Bounded LRU, keyed mutex + semaphore, bounded job queue with retries and DLQ, backoff, replay store, token buckets, structured logs, validated env. |
| Render | `src/lib/editor/render.ts` | Pure function: (spec, images, t) → canvas frame. |
| Export | `src/lib/editor/export.ts` | Frame loop → WebCodecs/mediabunny MP4, MediaRecorder fallback. |

## Why the catalog is bundled

A template is a few hundred bytes of JSON. Shipping it with the deployment makes
reads allocation-free, keeps the p95 at single-digit milliseconds, and removes a
network hop that could fail. The repository interface (`listTemplates`,
`getDetail`, `getMany`, `relatedTo`) is the seam: swapping in Postgres means
implementing those four functions, and nothing above changes.

## No N+1

`relatedTo` scores candidates from prebuilt `ratio` and `app` indexes in one pass;
`getMany` de-duplicates ids before lookup. A template page does one indexed read
plus one scoring pass, never a query per related card.

## Cursor pagination

The cursor encodes `(sortValue, id)` as base64url. The id is the tiebreaker, so a
row is never returned twice or skipped when two rows share a timestamp. There is
no offset: page 40 costs the same as page 1.

## Concurrency

`withLock(key, fn)` serialises read-modify-write sections (job state, analytics
counters, admin overrides). `Semaphore` caps concurrent queue work so a burst
cannot exhaust sockets or CPU. Queue jobs retry with jittered backoff and land in
a bounded dead-letter list instead of retrying forever.

## Renderer and exporter share one code path

`renderFrame` is the only place that knows how a spec becomes pixels. The preview
calls it on `requestAnimationFrame`; the exporter calls it once per output frame.
That is why the downloaded file matches what the user watched, and why a fix to
one fixes both.
