import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TemplateCard } from "@/components/template-card";
import { TemplateStage } from "@/components/template-stage";
import { ImportBar } from "@/components/import-bar";
import { localeHref, translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { env } from "@/lib/server/env";
import { getDetail } from "@/lib/server/catalog";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const detail = await getDetail(id).catch(() => null);
  if (!detail) return { title: "Template not found" };
  const title = `${detail.title} — ${detail.ratio} template`;
  const description = `${detail.slots} photo slots, ${detail.duration_s.toFixed(1)} seconds, ${detail.ratio}. Watch the preview, download the MP4, or render your own photos.`;
  return {
    title,
    description,
    alternates: { canonical: `/t/${id}`, languages: { en: `/t/${id}`, id: `/id/t/${id}` } },
    openGraph: {
      title,
      description,
      url: `/t/${id}`,
      images: [{ url: `/api/t/${id}/cover?w=lg`, width: 1080, height: 1080, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getDetail(id);
  if (!detail) notFound();
  const locale = await getLocale();
  const t = translator(locale);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: detail.title,
    url: `${env.NEXT_PUBLIC_SITE_URL}/t/${detail.id}`,
    genre: detail.app === "capcut" ? "CapCut template" : "Alight Motion preset",
    duration: `PT${Math.round(detail.duration_s)}S`,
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
          <span className="chip font-mono">{detail.duration_s.toFixed(1)}s</span>
          <span className="chip">{detail.tier === "pro" ? t("card.pro") : t("card.free")}</span>
          {detail.author ? <span className="chip">{detail.author}</span> : null}
        </div>
      </header>

      <TemplateStage detail={detail} locale={locale} />

      <section className="prose-page mt-10 max-w-3xl">
        <h2>{t("detail.about")}</h2>
        <p>
          {detail.title} runs {detail.duration_s.toFixed(1)} seconds at {detail.width}×{detail.height} with {detail.slots} photo
          slots. The preview above is the template rendered by its source; the panel under it renders your own photos into the
          same ratio, length and slot count, on your device.
        </p>
        {detail.songs.length > 0 ? (
          <>
            <h2>Music</h2>
            <ul>
              {detail.songs.slice(0, 6).map((song, index) => (
                <li key={index}>{[song.title, song.artist].filter(Boolean).join(" — ") || "Track"}</li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      {detail.related.length > 0 ? (
        <section className="mt-10">
          <h2 className="mb-4 text-lg font-semibold">{t("detail.related")}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {detail.related.map((template) => (
              <TemplateCard key={template.id} template={template} locale={locale} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-10 max-w-2xl">
        <ImportBar locale={locale} />
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
