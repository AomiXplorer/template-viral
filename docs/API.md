# API

Every endpoint answers JSON (or media), carries `x-request-id` and `X-RateLimit-*`,
and uses `application/problem+json` for errors:

```json
{ "error": "validation_failed", "message": "Invalid query parameters.", "requestId": "...", "details": {} }
```

Most of these are a hardened proxy over `templateviral.web.id`. The upstream call
gets a timeout, bounded retries, a cache and a circuit breaker; the browser gets a
stable contract with ETags and rate limits.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/templates` | `limit` (1-48), `next` (offset cursor), `app`, `ratio`, `slots`, `q`. `ETag`, `s-maxage=60, swr=300`. |
| GET | `/api/t/:id` | Detail + `related`, `songs`, `author`. `ETag`, `s-maxage=120`. |
| GET | `/api/t/:id/preview` | The template's rendered MP4, streamed. Forwards `Range` (206), `?download=1` sets an attachment filename. Edge cached 24h. |
| GET | `/api/t/:id/cover` | Cover JPEG, `?w=sm` (default) or `?w=lg`. Edge cached 7d. |
| GET | `/api/packages/:id` | Multi-ratio package. |
| POST | `/api/resolve-link` | `{ url, key? }` → `{ post, presets, external_links, scanned }`. 12/min, 3 per 15s burst. |
| POST | `/api/imports` | `{ url, source_post? }`, honours `Idempotency-Key`. `202` with a job. |
| GET | `/api/imports/:id` | Job state; poll until `template`/`template_id` appears. |
| GET | `/api/resolve-queue?key=` | Source queue snapshot for a resolve key. |
| GET | `/api/me` | Session user or `null`. |
| POST | `/api/auth/sign-in/social` | `{ provider, callbackURL }`. `501` until an OAuth client is configured. |
| POST | `/api/auth/sign-out` | Clears the session cookie. |
| POST | `/api/pageviews` | `{ path }` or `{ batch: [...] }`, max 25 events, forwarded upstream. |
| GET | `/api/refresh-notice` | Server-sent events: `hello`, `ping`, self-closes at 45s. |
| GET | `/api/health` | `200`/`503`; deep check of the upstream read path plus cache and breaker state. |
| GET | `/api/avatar/:id` | Deterministic SVG identicon, immutable cache. |
| GET | `/api/og/:id` | 1200×630 social card built from the template and its cover. |

## Rate limits

Token buckets per IP, per bucket name (in-process, or shared through Redis REST
when configured):

| Bucket | Limit |
| --- | --- |
| `templates` | 240/min |
| `template-detail` | 300/min |
| `preview` | 120/min |
| `cover` | 300/min |
| `resolve` | 12/min, 3/15s burst |
| `imports` | 20/min, 4/10s burst |
| `pageviews` | 600/min |

## Failure behaviour

| Upstream state | What the client sees |
| --- | --- |
| 4xx (bad link, unknown id) | The source's own message, with its status. |
| 429 / 5xx / timeout | `503` or `504` with `Retry-After`, or a cached/stale body for catalog reads. |
| Breaker open (6 consecutive failures) | Immediate `503` for 15s instead of piling on. |
