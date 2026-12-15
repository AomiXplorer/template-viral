import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { Gallery } from "@/components/gallery";
import { parseCatalogQuery, queryToSearch, type RawSearchParams } from "@/lib/catalog-query";
import { localeHref, translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { facets, listTemplates } from "@/lib/server/repo";

export const metadata: Metadata = {
  title: "Alight Motion presets",
  description:
    "Browse Alight Motion presets you can fill with your own photos and export as MP4 in the browser. Filter by aspect ratio and photo count.",
  alternates: { canonical: "/alight-motion", languages: { en: "/alight-motion", id: "/id/alight-motion" } },
};

export default async function AlightMotionHub({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const locale = await getLocale();
  const t = translator(locale);
  const params = await searchParams;
  const query = { ...parseCatalogQuery(params), app: "alight-motion" as const };
  const page = listTemplates(query);
  const facetData = facets("alight-motion");

  return (
    <>
      <header className="pb-6 pt-8">
        <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">Alight Motion presets</h1>
        <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-chalk-dim">
          Every preset here is a real timeline: photo slots, motion and a fixed duration. Pick one, drop your photos in, and
          export an MP4 without opening the app.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {facetData.ratios.map((entry) => (
            <Link key={entry.ratio} href={localeHref(locale, `/alight-motion/${entry.ratio.replace(":", "-")}`)} className="chip">
              {entry.ratio} · {entry.count}
            </Link>
          ))}
          {facetData.slots.map((entry) => (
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
