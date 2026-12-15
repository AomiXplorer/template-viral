# API

All endpoints live under `/api`, answer JSON, and carry `x-request-id`,
`X-RateLimit-*` headers, and either `cache-control: no-store` or a CDN cache
policy. Errors use `application/problem+json`:

```json
{ "error": "validation_failed", "message": "Invalid query parameters.", "requestId": "...", "details": {} }
```

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/templates` | `limit` (1-48), `cursor`, `app`, `ratio`, `slots`, `tier`, `ai`, `q`, `sort`. Cursor paginated, `ETag`, `s-maxage=60, stale-while-revalidate=300`. |
| GET | `/api/t/:id` | Detail plus `spec` and `related`. `ETag`, `s-maxage=120`. |
| GET | `/api/packages/:id` | Multi-ratio set with its projects. |
| POST | `/api/imports` | `{ url }`, honours `Idempotency-Key`. `202` queued, `200` replayed. |
| GET | `/api/imports/:id` | Job state: `queued`, `resolving`, `ready`, `failed` + `progress`. |
| POST | `/api/resolve-link` | `{ url }` → `202` with job and a preview match. |
| GET | `/api/resolve-queue?key=` | Bounded 4s long-poll for a job; also returns queue depth. |
| GET | `/api/me` | Session user or `null`. |
| POST | `/api/auth/sign-in/social` | `{ provider, callbackURL }`. `501` until an OAuth client is configured. |
| POST | `/api/auth/sign-out` | Clears the session cookie. |
| POST | `/api/pageviews` | `{ path, templateId }` or `{ batch: [...] }`, max 25 events. |
| GET | `/api/refresh-notice` | Server-sent events: `hello`, `ping` heartbeat, self-closes at 45s. |
| GET | `/api/health` | `200`/`503` with per-subsystem checks. |
| GET | `/api/avatar/:id` | Deterministic SVG identicon, immutable cache. |
| GET | `/api/og/:id` | 1200×630 social card generated from the template. |
| PUT | `/api/admin/templates/:id` | Requires `x-admin-token`. `{ title?, tier? }`. |

## Rate limits

Token buckets per IP, per bucket name (in-process, or shared through Redis REST
when configured):

| Bucket | Limit |
| --- | --- |
| `templates` | 240/min |
| `template-detail` | 300/min |
| `imports` | 20/min, 4/10s burst |
| `resolve` | 20/min, 3/10s burst |
| `pageviews` | 600/min |
| `admin-write` | 30/min |

Exceeding a bucket returns `429` with `Retry-After`.

## Caching

`GET /api/templates` and `/api/t/:id` return a weak `ETag`; a request with a
matching `If-None-Match` gets `304` with no body. Responses also carry a CDN
policy so the edge can serve repeats without waking a function.
