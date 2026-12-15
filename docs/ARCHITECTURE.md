# Architecture

```
browser ── page ──────────────► React Server Components
        │                        └─ lib/server/catalog.ts ─► lib/server/upstream.ts ─► templateviral.web.id
        ├─ gallery card ──────► source cover / preview (direct, no egress through us)
        ├─ editor canvas ─────► lib/editor/{spec,render,export}.ts ─► WebCodecs ─► MP4
        └─ fetch /api/* ──────► lib/server/gateway.ts ─► handler ─► upstream
```

One page tree serves both locales. `src/middleware.ts` rewrites `/id/*` to `/*` and
tags the request with `x-locale`; `getLocale()` reads it, so no component knows
about routing.

## Layers

| Layer | Files | Responsibility |
| --- | --- | --- |
| Upstream client | `lib/server/upstream.ts` | Fetch with timeout, bounded retries, TTL cache, circuit breaker, error mapping; streaming variant for media. |
| Catalog | `lib/server/catalog.ts` | Query translation (`next` → `offset`), id validation, facet counts, media URL builders. |
| Gateway | `lib/server/gateway.ts` | request id → CORS → rate limit → handler → error mapping. |
| Primitives | `cache.ts`, `lock.ts`, `queue.ts`, `retry.ts`, `idempotency.ts`, `rate-limit.ts`, `logger.ts`, `env.ts` | Bounded LRU, keyed mutex, bounded queue with retries, jittered backoff, replay store, token buckets, structured logs, validated env. |
| Render | `lib/editor/spec.ts`, `render.ts` | Metadata → layer timeline; layer timeline → canvas frame. |
| Export | `lib/editor/export.ts` | Frame loop → WebCodecs/mediabunny MP4, MediaRecorder fallback. |

## Why the mirror is shaped this way

The source is a third party with no SLA. Three decisions follow:

1. **Nothing blocks a page render on a fresh upstream call.** Catalog reads are
   cached and have a fallback; a degraded upstream renders an empty state, not a
   500.
2. **The breaker is per instance and short.** Six consecutive failures open it for
   15 seconds, which stops a slow upstream from consuming the whole function
   concurrency budget.
3. **Media is hot-linked, not proxied, for playback.** Cards and players load the
   source MP4 directly, so a gallery view costs this deployment nothing. The proxy
   exists for downloads (cross-origin `download` is ignored by browsers) and for
   edge caching of repeats.

## Pagination

Upstream paginates by `offset` and reports the next offset as `next`. The app
exposes that as an opaque cursor, validates it is numeric, and translates it back
to `offset`. Clients never send an arbitrary offset, and the client de-duplicates
ids on append.

## The renderer boundary

`lib/editor/spec.ts` builds a layer timeline from the template's slot count, ratio
and duration, with a cut pattern derived from a stable hash of the template id.
`lib/editor/render.ts` turns that into a canvas frame; `lib/editor/export.ts` calls
it once per output frame.

This is deliberately not presented as "your photos in their scene": the source's
project files are not public. What the app guarantees is that your render matches
the template's numbers exactly, and that the template's own MP4 is one click away.

## Concurrency and failure handling

- `withLock(key, fn)` serialises read-modify-write sections (idempotency records,
  job state).
- `Semaphore` caps concurrent work inside the queue.
- Retries use full jitter with a deadline, so a slow dependency fails fast instead
  of storming.
- Every store (cache, idempotency, queue, breaker) is bounded and swept.
