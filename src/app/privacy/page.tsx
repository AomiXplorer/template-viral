import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What this site stores, what it never stores, and how photos are handled.",
  alternates: { canonical: "/privacy", languages: { id: "/id/privacy" } },
};

export default function Privacy() {
  return (
    <article className="prose-page max-w-3xl pt-8">
      <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">Privacy policy</h1>
      <p className="mt-3">Last updated: 16 December 2026</p>
      <h2>Photos stay on your device</h2>
      <p>
        When you add photos to a template, the browser decodes them locally and draws them on a canvas. The files are never
        uploaded, so there is no server copy to delete. Closing the tab clears them.
      </p>
      <h2>What the server sees</h2>
      <ul>
        <li>The page you requested, the catalog response, and a coarse request log (path, status, timing, request id).</li>
        <li>An anonymous view count per template. No cookie is required and no cross-site identifier is set.</li>
        <li>If you paste a share link, that link is sent to the template source so it can read the post and list the templates shared in it.</li>
        <li>Catalog pages, preview videos and covers are fetched from the template source (templateviral.web.id) on your behalf.</li>
      </ul>
      <h2>Cookies</h2>
      <p>
        A session cookie is only written if you sign in. It is HttpOnly, SameSite=Lax, and expires after seven days. Without
        signing in, no cookie is set.
      </p>
      <h2>Third parties</h2>
      <p>
        The site is served by a hosting provider that processes requests on our behalf and keeps its own access logs. The
        template source is a third party that serves the catalog, previews and link resolution. There are no advertising
        networks, no third-party analytics scripts and no embedded trackers.
      </p>
      <h2>Your choices</h2>
      <p>
        Do Not Track is honoured for the view counter. You can use every template without an account, and nothing about your
        photos is retained anywhere.
      </p>
    </article>
  );
}
