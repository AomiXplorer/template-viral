import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { Gallery } from "@/components/gallery";
import { parseCatalogQuery, queryToSearch, type RawSearchParams } from "@/lib/catalog-query";
import { localeHref, translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { facets, listTemplates } from "@/lib/server/catalog";

export const metadata: Metadata = {
  title: "Alight Motion presets",
  description:
    "Browse Alight Motion presets with real previews. Watch each template, then download its MP4 or build your own video from your photos in the same ratio and slot count.",
  alternates: { canonical: "/alight-motion", languages: { en: "/alight-motion", id: "/id/alight-motion" } },
};

export default async function AlightMotionHub({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const locale = await getLocale();
  const t = translator(locale);
  const params = await searchParams;
  const query = { ...parseCatalogQuery(params), app: "alight-motion" as const };
  const [page, facetData] = await Promise.all([listTemplates(query), facets("alight-motion")]);

  return (
    <>
      <header className="pb-6 pt-8">
        <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">Alight Motion presets</h1>
        <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-chalk-dim">
          {facetData.total} presets, each with its rendered preview. Open one to watch it play, grab its MP4, or render your own
          photos into the same ratio, length and slot count.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {facetData.ratios.map((entry) => (
            <Link key={entry.ratio} href={localeHref(locale, `/alight-motion/${entry.ratio.replace(":", "-")}`)} className="chip">
              {entry.ratio} · {entry.count}
            </Link>
          ))}
          {facetData.slots.slice(0, 8).map((entry) => (
            <Link key={entry.slots} href={localeHref(locale, `/alight-motion/${entry.slots}-photos`)} className="chip">
              {entry.slots} photos · {entry.count}
            </Link>
          ))}
        </div>
      </header>
      <div className="mb-5">
        <FilterBar locale={locale} basePath={localeHref(locale, "/alight-motion")} ratios={facetData.ratios} slots={facetData.slots} />
      </div>
      <Gallery initial={page} locale={locale} query={queryToSearch(query)} emptyLabel={t("filter.empty")} />
    </>
  );
}
