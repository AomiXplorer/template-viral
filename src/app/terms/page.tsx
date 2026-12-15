import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that apply to using this template gallery and editor.",
  alternates: { canonical: "/terms", languages: { id: "/id/terms" } },
};

export default function Terms() {
  return (
    <article className="prose-page max-w-3xl pt-8">
      <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">Terms of service</h1>
      <p className="mt-3">Last updated: 16 December 2026</p>
      <h2>Using the site</h2>
      <p>
        You may use the templates and the editor for personal and commercial videos. You are responsible for the photos and
        media you add, and for having the rights to use them.
      </p>
      <h2>Your content</h2>
      <p>
        Your photos remain yours. Because they are never uploaded, we cannot access, copy, moderate or restore them. Keep your
        own copies of anything you care about.
      </p>
      <h2>Template source</h2>
      <p>
        Templates, previews and link resolution come from templateviral.web.id. Template credits belong to their authors; this
        site does not claim ownership of them and is not affiliated with CapCut or Alight Motion.
      </p>
      <h2>Availability</h2>
      <p>
        The service is provided as is, without warranty. Templates may change or be removed, and an export can fail on an
        unsupported browser or a device without enough memory.
      </p>
      <h2>Acceptable use</h2>
      <ul>
        <li>Do not use the site to build or distribute unlawful, harassing or infringing material.</li>
        <li>Do not attempt to overload the service, bypass rate limits or scrape the catalog at volume.</li>
        <li>Do not present the site as your own product.</li>
      </ul>
      <h2>Liability</h2>
      <p>
        To the extent permitted by law, we are not liable for indirect or consequential loss arising from use of the site,
        including lost exports or lost files.
      </p>
    </article>
  );
}
