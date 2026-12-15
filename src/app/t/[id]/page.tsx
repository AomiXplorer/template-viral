import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TemplateCard } from "@/components/template-card";
import { TemplateStage } from "@/components/template-stage";
import { ImportBar } from "@/components/import-bar";
import { localeHref, translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { env } from "@/lib/server/env";
import { allIds, getDetail } from "@/lib/server/repo";

export const revalidate = 300;

export function generateStaticParams() {
  return allIds().slice(0, 48).map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const detail = getDetail(id);
  if (!detail) return { title: "Template not found" };
  const title = `${detail.title} — ${detail.ratio} template`;
  const description = `${detail.slots} photo slots, ${detail.duration.toFixed(1)} seconds, ${detail.ratio}. Fill it with your photos and export an MP4 in the browser.`;
  return {
    title,
    description,
    alternates: { canonical: `/t/${id}`, languages: { en: `/t/${id}`, id: `/id/t/${id}` } },
    openGraph: {
      title,
      description,
      url: `/t/${id}`,
      images: [{ url: `/api/og/${id}`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`/api/og/${id}`] },
  };
}

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = getDetail(id);
  if (!detail) notFound();
  const locale = await getLocale();
  const t = translator(locale);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: detail.title,
    url: `${env.NEXT_PUBLIC_SITE_URL}/t/${detail.id}`,
    genre: detail.app === "capcut" ? "CapCut template" : "Alight Motion preset",
    duration: `PT${Math.round(detail.duration)}S`,
    isAccessibleForFree: detail.tier === "free",
    publisher: { "@type": "Organization", name: "Template Viral" },
  };

  return (
    <>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 pt-6 text-[0.74rem] text-chalk-mute">
        <Link href={localeHref(locale, "/")} className="hover:text-chalk">
          {t("nav.all")}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={localeHref(locale, `/${detail.app}`)} className="hover:text-chalk">
          {detail.app === "capcut" ? t("nav.capcut") : t("nav.alight")}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate text-chalk-dim">{detail.title}</span>
      </nav>

      <header className="pb-5 pt-3">
        <h1 className="text-[clamp(1.4rem,4vw,2rem)] font-bold leading-tight">{detail.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.74rem]">
          <span className="chip">{detail.ratio}</span>
          <span className="chip">
            {detail.slots} {t("card.slots")}
          </span>
          <span className="chip font-mono">{detail.duration.toFixed(1)}s</span>
          <span className="chip">{detail.tier === "pro" ? t("card.pro") : t("card.free")}</span>
          <span className="chip font-mono text-chalk-faint">{detail.recipe}</span>
        </div>
      </header>

      <TemplateStage detail={detail} locale={locale} />

      <section className="prose-page mt-10 max-w-3xl">
        <h2>{t("detail.about")}</h2>
        <p>
          {detail.title} runs {detail.duration.toFixed(1)} seconds at {detail.width}×{detail.height}, with{" "}
          {detail.slots} photo slots laid out on a fixed timeline. Photos are scaled to cover each slot, so any crop works:
          portrait, square or landscape. The editor draws every frame on your device, and the exporter encodes those same
          frames, which is why the download matches the preview.
        </p>
        <ul>
          <li>Aspect ratio {detail.ratio}, so it drops into Reels, TikTok or a feed post without letterboxing.</li>
          <li>{detail.slots} slots — a template with more slots than photos you have will show numbered placeholders.</li>
          <li>Export is H.264 MP4 at 30 fps when the browser supports WebCodecs, otherwise a WebM file.</li>
        </ul>
        {detail.package ? (
          <p>
            {t("detail.package")}:{" "}
            <Link href={localeHref(locale, `/p/${detail.package.id}`)} className="text-chalk underline decoration-line-strong underline-offset-4">
              {detail.package.title}
            </Link>{" "}
            ({detail.package.projects.length} versions).
          </p>
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold">{t("detail.related")}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {detail.related.map((template) => (
            <TemplateCard key={template.id} template={template} locale={locale} />
          ))}
        </ul>
      </section>

      <section className="mt-10 max-w-2xl">
        <ImportBar locale={locale} />
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
