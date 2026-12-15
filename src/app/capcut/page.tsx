import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { Gallery } from "@/components/gallery";
import { parseCatalogQuery, queryToSearch, type RawSearchParams } from "@/lib/catalog-query";
import { localeHref, translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { facets, listTemplates } from "@/lib/server/repo";

export const metadata: Metadata = {
  title: "CapCut templates",
  description:
    "CapCut style templates with photo slots and motion, rendered and exported to MP4 in your browser. Filter by ratio and photo count.",
  alternates: { canonical: "/capcut", languages: { en: "/capcut", id: "/id/capcut" } },
};

export default async function CapcutHub({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const locale = await getLocale();
  const t = translator(locale);
  const params = await searchParams;
  const query = { ...parseCatalogQuery(params), app: "capcut" as const };
  const page = listTemplates(query);
  const facetData = facets("capcut");

  return (
    <>
      <header className="pb-6 pt-8">
        <h1 className="text-[clamp(1.6rem,4.4vw,2.3rem)] font-bold leading-tight">CapCut templates</h1>
        <p className="mt-2 max-w-2xl text-[0.92rem] leading-relaxed text-chalk-dim">
          CapCut style cuts with the same promise: your photos, the template&apos;s timing, an MP4 at the end. Nothing to
          install and nothing uploaded.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {facetData.ratios.map((entry) => (
            <Link key={entry.ratio} href={localeHref(locale, `/capcut/${entry.ratio.replace(":", "-")}`)} className="chip">
              {entry.ratio} · {entry.count}
            </Link>
          ))}
          {facetData.slots.map((entry) => (
            <Link key={entry.slots} href={localeHref(locale, `/capcut/${entry.slots}-photos`)} className="chip">
              {entry.slots} photos · {entry.count}
            </Link>
          ))}
        </div>
      </header>
      <div className="mb-5">
        <FilterBar locale={locale} basePath={localeHref(locale, "/capcut")} ratios={facetData.ratios} slots={facetData.slots} />
      </div>
      <Gallery initial={page} locale={locale} query={queryToSearch(query)} emptyLabel={t("filter.empty")} />
    </>
  );
}
