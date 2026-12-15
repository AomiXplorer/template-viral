# Template Viral

A video-template gallery with an in-browser editor and MP4 export, built as a
Next.js 15 (App Router) TypeScript application. Pick a template, drop photos into
its slots, scrub the timeline, export the video. Photos never leave the browser.

## What it does

- **Gallery** with cursor pagination, search, aspect-ratio / photo-count / sort filters.
- **Template pages** at `/t/:id` with a real first-frame preview, slot editor,
  timeline scrubber and export.
- **Editor** that renders every frame from the template's own data, so the export
  matches the preview. H.264 MP4 through WebCodecs; WebM fallback where the
  browser cannot encode H.264.
- **Link import**: paste a TikTok / YouTube / CapCut / Alight Motion share link and
  the server resolves it through a bounded queue with SSRF guards.
- **Two locales** (`/` and `/id`) from one page tree, with hreflang and canonicals.
- **API surface** at `/api/*` documented in [docs/API.md](docs/API.md).

## Stack

Next.js 15 · React 19 · TypeScript (strict) · Tailwind CSS · zod · mediabunny
(WebCodecs MP4 muxing) · no database required (catalog is bundled JSON; every
server primitive has a Redis/Postgres adapter point).

## Getting started

```bash
npm install
npm run seed        # regenerate data/templates.json (optional)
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
scripts/seed.mjs        deterministic catalog generator
data/templates.json     the generated catalog
docs/                   architecture, API, production notes
deploy/k8s              manifests for a container deployment
```

## Deploying

**Vercel** — import the repo, framework preset Next.js, set the env vars from
`.env.example`. `vercel.json` pins the function regions and headers.

**Container** — `docker build -t template-viral . && docker run -p 3000:3000 template-viral`
(the image uses the Next standalone output). Kubernetes manifests are in
`deploy/k8s`.

## How templates work

A template is data, not a video:

```jsonc
{
  "id": "1", "ratio": "1:1", "width": 1080, "height": 1080, "duration": 18.6, "slots": 6,
  "layers": [
    { "kind": "slot", "slot": 0, "x": 0.07, "y": 0.07, "w": 0.42, "h": 0.86,
      "motion": "kenburns", "from": 0, "to": 8.5, "fade": 0.35 }
  ],
  "fx": { "vignette": true, "grain": true, "scanlines": false, "letterbox": false }
}
```

`renderFrame(ctx, spec, images, t)` turns that into one canvas frame;
`exportVideo()` calls it for every frame and encodes the result. Adding a template
means adding data, not code.

## Licence

Application code: MIT. The generated catalog in `data/` is produced by
`scripts/seed.mjs` and contains no third-party media.
