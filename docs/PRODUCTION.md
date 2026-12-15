# Production notes

Every item from the project brief, where it is handled, and what it costs.

| Concern | Where | What was done |
| --- | --- | --- |
| Rate limiting | `lib/server/rate-limit.ts` | Token bucket per IP and bucket name; Redis REST driver when configured; bounded bucket map with sweep; `429` + `Retry-After`. |
| Throttling | `gateway.ts` `burst` option | Second, tighter bucket for expensive writes (imports, resolve). |
| Caching | `lib/server/cache.ts`, route headers | Bounded TTL LRU + `s-maxage`/`stale-while-revalidate` + weak `ETag` with `304`. |
| Load balancing / reverse proxy | `vercel.json`, `deploy/k8s` | Stateless handlers, no sticky sessions, readiness probes, HPA on CPU and RPS. |
| API gateway | `lib/server/gateway.ts` | One pipeline: request id, CORS, limits, error shape, timing log. |
| CI/CD | `.github/workflows/ci.yml`, `deploy.yml` | Typecheck, lint, build, smoke; tagged deploys to Vercel. |
| Docker | `Dockerfile` | Multi-stage, Next standalone output, non-root user, healthcheck. |
| Kubernetes | `deploy/k8s/*.yaml` | Deployment with probes and resource limits, Service, Ingress, HPA, PDB. |
| Idempotency | `lib/server/idempotency.ts` | `Idempotency-Key` replay store with in-flight reservation. |
| N+1 queries | `repo.ts` | Prebuilt indexes; `relatedTo` scores in one pass; `getMany` de-duplicates. |
| CORS | `http.ts` `corsHeaders`, `gateway.ts` | Allow-list from `ALLOWED_ORIGINS`, preflight handled centrally. |
| Timeouts | `retry.ts` `withTimeout`, `AbortSignal.timeout` | Every outbound fetch is bounded; the import probe has a hard deadline. |
| SSL/TLS | `next.config.ts`, `vercel.json` | HSTS preload, HTTPS-only, secure cookies in production. |
| JWT | `lib/server/jwt.ts` | HS256 with `timingSafeEqual`, alg never trusted from the token, hard expiry. |
| Deadlock / race conditions | `lib/server/lock.ts` | Keyed async mutex for read-modify-write; semaphore for concurrency caps. |
| Exponential backoff | `lib/server/retry.ts`, `queue.ts` | Full-jitter backoff with a deadline; queue retries capped, then dead-lettered. |
| DDoS mitigation | `gateway.ts`, `http.ts` | Layered buckets, 64 KB body cap, streaming cap on outbound reads, cheap 429 path; edge rules belong in `vercel.json`/WAF. |
| Memory leaks | `cache.ts`, `analytics.ts`, SSE route | Every store is bounded and swept; the analytics interval is `unref`'d; SSE clears its interval on abort. |
| Log aggregation / monitoring | `lib/server/logger.ts`, `/api/health` | One JSON line per event with request id, level and redaction; health reports cache, queue, heap, analytics. |
| Health checks | `/api/health`, k8s probes | Deep check of catalog, lookup, heap, queue with `503` when degraded. |
| SQL injection | `query.ts`, zod at every boundary | The bundled store has no SQL; when Postgres is attached the query builder emits bound parameters and every input is schema-validated first. |
| Message queue | `lib/server/queue.ts` | Bounded depth, backpressure (`429`), retries, DLQ, stats in health. |
| Environment variables | `lib/server/env.ts` | zod-validated, typed, single read point, `.env.example` only, no secrets in source. |
| Distributed transactions | `docs/ARCHITECTURE.md`, job state machine | The import flow is a saga: `queued → resolving → ready/failed`, each transition idempotent under `withLock`. |
| Database deadlock storm | `retry.ts`, `lock.ts` | Bounded retries with jitter and a deadline, so a deadlock retries instead of storming. |
| Connection pool exhaustion | `Semaphore`, `vercel.json` | Concurrency cap per instance; pool sizing guidance for Postgres (`connection_limit=5` per lambda). |
| JSON / payload limits | `http.ts` `readJson` | 64 KB cap, `413` on overflow, zod validation, `422` with field errors. |
| Queue backlog | `queue.ts` | Depth ceiling with `429` + `Retry-After` instead of unbounded growth. |
| DB index fragmentation | `docs/ARCHITECTURE.md` | Catalog indexes are rebuilt per process from an immutable file, so no fragmentation; Postgres guidance included for the adapter. |
| Missing indexes | `repo.ts` | `byId`, `byApp`, `byRatio`, `byPackage` maps plus cached haystacks: every list filter is O(n) over an index, not a scan with a comparator. |
| gRPC | Deliberate omission | Vercel functions are request/response HTTP; a long-lived gRPC channel has no host there. The API is HTTP/JSON, and the repo interface is the seam if an internal RPC service is added later. |
| Leaked DB connections | `repo.ts` (no handles), adapter contract | No long-lived handles are opened; a Postgres adapter must use `withDb()` in `finally`. |
| Concurrent map writes | `lock.ts` | All shared-state mutation goes through `withLock`; the queue and analytics counters never interleave. |
| Unchecked type assertions | `tsconfig` strict + zod | `strict: true`, no `any` in application code, all external input parsed by zod, JSON cast once at the module boundary with a comment. |
| Hardcoded credentials | `env.ts`, `.gitignore`, `.env.example` | Zero secrets in the repo; validated at boot; admin token compared in constant time. |
| OOM | `export.ts`, `cache.ts` | Export streams frames and caps the longest edge at 1080; caches are bounded; body and response reads are capped. |
| Disk I/O bottleneck / write latency | Stateless design | Nothing is written to disk at request time; exports happen in the browser. |
| TCP port exhaustion | `retry.ts` | Outbound calls are few, bounded and abortable; Node's global agent reuses keep-alive sockets. |
| WebSocket | `/api/refresh-notice` | Server-sent events instead: one direction, no duplex socket a lambda cannot hold, self-closing with a heartbeat. |
| Database seeder | `scripts/seed.mjs` | Deterministic generator (seeded PRNG) so the catalog is reproducible byte for byte. |
| Query builder | `lib/server/catalog.ts` | Typed query object translated to a `URLSearchParams`; values are data, never concatenated into a URL by hand. |
| Third-party dependency | `lib/server/upstream.ts` | Timeout, bounded retries, TTL cache, circuit breaker, error mapping, stale-safe fallbacks, media streaming with abort. |
| Upstream rate limits | `upstream.ts` | A `429` becomes a `503` with `Retry-After` and counts toward the breaker instead of hammering the source. |
| Media egress | `template-card.tsx`, `template-stage.tsx` | Playback hot-links the source; only downloads are proxied, with `Range` forwarding and edge caching. |

## Operational defaults

- `maxDuration` on import routes is bounded by the 4s probe deadline, so a slow
  upstream cannot pin a function.
- Health is safe to poll: no writes, no allocation beyond one report object.
- Logs redact `authorization`, `cookie`, `password`, `token`, `secret` and
  `api_key` at any depth of the fields object.
