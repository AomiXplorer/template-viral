# Template Viral

A working mirror of templateviral.web.id: the real catalog, the real previews and
the real link resolver, plus an editor that renders your own photos into the same
shape and exports an MP4. Next.js 15 (App Router), TypeScript, deployed on Vercel.

## What it does

- **Real catalog**: `/api/templates`, `/api/t/:id`, `/api/packages/:id` proxy the
  source with caching, ETags, timeouts, retries and a circuit breaker. Nothing is
  seeded or invented.
- **Real previews**: gallery cards show the source cover, then play the source MP4
  on hover; template pages play it in full. Previews and covers are also streamed
  through `/api/t/:id/preview` and `/api/t/:id/cover` so they can be downloaded and
  cached at the edge.
- **Link resolution**: paste a TikTok / YouTube / CapCut / Alight Motion link and
  `/api/resolve-link` reads the post and lists the templates shared in it;
  `/api/imports` queues a full import for the link and is polled to completion.
- **Photo editor**: renders your photos into the template's slot count, ratio and
  duration on a canvas, then encodes H.264 MP4 through WebCodecs (WebM fallback).
  Photos never leave the device.
- **Two locales** (`/` and `/id`) from one page tree, with hreflang and canonicals.
- **API surface** at `/api/*` documented in [docs/API.md](docs/API.md).

## What is not mirrored

The source's private project files (the actual Alight Motion scene) are not public,
so the photo render uses the template's numbers with a generated cut pattern
rather than the original scene graph. The template's own MP4 is downloadable
as-is. See `docs/ARCHITECTURE.md`.

## Stack

Next.js 15 · React 19 · TypeScript (strict) · Tailwind CSS · zod · mediabunny
(WebCodecs MP4 muxing) · no database required (catalog is bundled JSON; every
server primitive has a Redis/Postgres adapter point).

## Getting started

```bash
npm install
npm run dev         # http://localhost:3000
npm run build && npm start
npm run smoke       # hits every route and API against a running server
npm run typecheck
```

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SITE_URL`,
`SESSION_SECRET` and `ADMIN_TOKEN` before deploying.

## Layout

```
src/app                 routes (pages + /api route handlers)
src/components          UI: gallery, cards, editor stage, import bar
src/lib/editor          canvas renderer + WebCodecs exporter
src/lib/server          env, logger, rate limit, cache, queue, repo, gateway
src/lib/types.ts        the template data contract
docs/                   architecture, API, production notes
deploy/k8s              manifests for a container deployment
```

## Deploying

**Vercel** — import the repo, framework preset Next.js, set the env vars from
`.env.example`. `vercel.json` pins the function regions and headers.

**Container** — `docker build -t template-viral . && docker run -p 3000:3000 template-viral`
(the image uses the Next standalone output). Kubernetes manifests are in
`deploy/k8s`.

## How the two halves fit

```
upstream (templateviral.web.id)
  /api/templates ─┐
  /api/t/:id      ├─► lib/server/upstream.ts ─► lib/server/catalog.ts ─► pages + /api
  /api/resolve-link ┘        cache · retry · timeout · breaker

browser
  photos ─► lib/editor/spec.ts ─► lib/editor/render.ts ─► canvas ─► WebCodecs ─► MP4
```

The renderer is the only place that turns a spec into pixels; the preview and the
exporter share it, so what you see is what you get.

## Licence

Application code: MIT. The generated catalog in `data/` is produced by
`scripts/seed.mjs` and contains no third-party media.
