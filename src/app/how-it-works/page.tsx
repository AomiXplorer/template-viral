import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { localeHref } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How a template goes from the source catalog to an MP4 in your browser: real previews, a local photo render, and a download you can keep.",
  alternates: { canonical: "/how-it-works", languages: { id: "/id/how-it-works" } },
};

const STEPS = [
  {
    title: "Browse the real catalog",
    body: "The gallery reads the template source directly: titles, ratios, slot counts, durations and previews are theirs. Cards show the cover first and only load the video when you hover, so a page of 24 cards stays light.",
  },
  {
    title: "Watch the template play",
    body: "Each template page plays the source's own rendered MP4. That is the template exactly as its author made it, streamed through this domain so it can be cached and downloaded.",
  },
  {
    title: "Render your own photos",
    body: "The editor under the preview takes your photos into the template's slot count, aspect ratio and duration, and draws the frames on your device. Photos are decoded locally and never uploaded.",
  },
  {
    title: "Export the MP4",
    body: "Your render is encoded with WebCodecs into an H.264 MP4. Browsers that cannot encode H.264 get a WebM instead. The template's own MP4 is also downloadable in one click.",
  },
];

export default async function HowItWorks() {
  const locale = await getLocale();
  return (
    <article className="prose-page max-w-3xl pt-8">
      <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">How it works</h1>
      <p className="mt-3">
        This site is a mirror with an editor attached. The catalog, the previews and the link resolver come from the template
        source; the photo render and the video export happen in your browser.
      </p>
      <ol className="mt-6 space-y-5">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-ink-600 font-mono text-[0.7rem] text-acid">
              {index + 1}
            </span>
            <div>
              <h2 className="!mt-0 text-base font-semibold">{step.title}</h2>
              <p className="!mb-0">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <h2>What is mirrored, and what is not</h2>
      <p>
        Mirrored: the template list, detail pages, related templates, preview videos, covers, link resolution and import jobs.
        Not mirrored: the source&apos;s private project files. They are not public, so the photo render uses the template&apos;s
        numbers (slots, ratio, duration) with a generated cut pattern rather than the original scene.
      </p>
      <h2>Privacy</h2>
      <p>
        Photos stay in the tab. Requests to this site are logged with a request id; the catalog and previews are fetched from the
        template source on your behalf.
      </p>
      <p>
        <Link href={localeHref(locale, "/")} className="text-chalk underline decoration-line-strong underline-offset-4">
          Back to the templates
        </Link>
      </p>
    </article>
  );
}
