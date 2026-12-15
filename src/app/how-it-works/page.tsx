import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "@/lib/locale";
import { localeHref } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How a template becomes an MP4 in your browser: pick a layout, fill the photo slots, preview the timeline, export with WebCodecs.",
  alternates: { canonical: "/how-it-works", languages: { id: "/id/how-it-works" } },
};

const STEPS = [
  {
    title: "Pick a template",
    body: "Filter by app, aspect ratio or how many photos you have. Each card is a real first frame of the template, not a stock image.",
  },
  {
    title: "Fill the slots",
    body: "Add one photo per slot. Photos are cropped to cover, so portrait or landscape both work. Nothing is uploaded: the file is decoded in the tab.",
  },
  {
    title: "Preview the timeline",
    body: "Scrub or play. Every cut, zoom and fade is computed from the template's own timing, at the ratio you picked.",
  },
  {
    title: "Export the video",
    body: "The exporter renders each frame on a canvas and encodes it with WebCodecs into an H.264 MP4. If your browser cannot encode H.264, you get a WebM instead.",
  },
];

export default async function HowItWorks() {
  const locale = await getLocale();
  return (
    <article className="prose-page max-w-3xl pt-8">
      <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">How it works</h1>
      <p className="mt-3">
        A template is data: a list of layers, each with a position, a size and a time window. The editor turns that data into
        one canvas frame per moment, and the exporter runs the same function for every frame it encodes. There is no second
        renderer, so the file matches the preview.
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
      <h2>What you need</h2>
      <p>
        A modern browser. Chrome, Edge and Safari 17+ encode MP4 in the tab; Firefox currently falls back to WebM. A phone
        with 4 GB of RAM handles a 30 second 1080p export comfortably; very long templates with many photos need more.
      </p>
      <h2>Privacy</h2>
      <p>
        Photos stay in the tab. The only network calls are for the page itself, the catalog and anonymous view counts. There is
        no account requirement and no watermark on the export.
      </p>
      <p>
        <Link href={localeHref(locale, "/")} className="text-chalk underline decoration-line-strong underline-offset-4">
          Back to the templates
        </Link>
      </p>
    </article>
  );
}
