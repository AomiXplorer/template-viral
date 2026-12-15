import Link from "next/link";
import type { Metadata } from "next";
import { FilterBar } from "@/components/filter-bar";
import { Gallery } from "@/components/gallery";
import { ImportBar } from "@/components/import-bar";
import { TemplatePoster } from "@/components/template-poster";
import { parseCatalogQuery, queryToSearch, type RawSearchParams } from "@/lib/catalog-query";
import { localeHref, translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { facets, listTemplates, getTemplate } from "@/lib/server/repo";
import { toSummary } from "@/lib/server/repo";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: { en: "/", id: "/id", "x-default": "/" } },
};

export default async function HomePage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const locale = await getLocale();
  const t = translator(locale);
  const params = await searchParams;
  const query = parseCatalogQuery(params);
  const page = listTemplates(query);
  const facetData = facets();
  const featured = getTemplate("1") ?? getTemplate(page.items[0]?.id ?? "1");

  return (
    <>
      <section className="grid gap-8 pb-10 pt-8 md:grid-cols-[minmax(0,1fr)_17rem] md:items-center md:pt-12">
        <div>
          <h1 className="text-[clamp(1.7rem,5vw,2.6rem)] font-bold leading-[1.1]">{t("home.title")}</h1>
          <p className="mt-3 max-w-xl text-[0.95rem] leading-relaxed text-chalk-dim">{t("home.sub")}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={localeHref(locale, `/t/${featured?.id ?? "1"}`)} className="btn-primary">
              {t("home.cta")}
            </Link>
            <Link href="#templates" className="btn-ghost">
              {t("home.browse")}
            </Link>
          </div>
          <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.78rem] text-chalk-mute">
            <div className="flex items-center gap-1.5">
              <dt className="font-mono text-chalk">{page.counts.all}</dt>
              <dd>templates</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="font-mono text-chalk">4</dt>
              <dd>aspect ratios</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="font-mono text-chalk">0</dt>
              <dd>uploads</dd>
            </div>
          </dl>
        </div>
        {featured ? (
          <Link
            href={localeHref(locale, `/t/${featured.id}`)}
            className="group relative hidden overflow-hidden rounded-card border border-line bg-ink-700 md:block"
          >
            <TemplatePoster spec={featured} />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900 to-transparent p-3 pt-8">
              <p className="text-[0.78rem] font-medium">{featured.title}</p>
              <p className="font-mono text-[0.66rem] text-chalk-mute">
                {featured.ratio} · {featured.slots} slots
              </p>
            </div>
          </Link>
        ) : null}
      </section>

      <section id="templates" className="scroll-mt-20">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">{t("home.ready")}</h2>
          <p className="text-[0.76rem] text-chalk-mute">
            {page.items.length} of {page.counts.all}
          </p>
        </div>
        <div className="mb-5">
          <FilterBar
            locale={locale}
            basePath={localeHref(locale, "/")}
            ratios={facetData.ratios.map((entry) => ({ ratio: entry.ratio, count: entry.count }))}
            slots={facetData.slots}
          />
        </div>
        <Gallery initial={page} locale={locale} query={queryToSearch(query)} emptyLabel={t("filter.empty")} />
      </section>

      <section className="mt-12 grid gap-4 md:grid-cols-2">
        <ImportBar locale={locale} />
        <div className="panel p-4">
          <h2 className="text-sm font-semibold">{t("home.import")}</h2>
          <p className="mt-1 text-[0.8rem] leading-relaxed text-chalk-mute">{t("home.importHelp")}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {facetData.ratios.map((entry) => (
              <Link key={entry.ratio} href={localeHref(locale, `/alight-motion/${entry.ratio.replace(":", "-")}`)} className="chip">
                {entry.ratio}
              </Link>
            ))}
            {facetData.slots.slice(0, 4).map((entry) => (
              <Link key={entry.slots} href={localeHref(locale, `/capcut/${entry.slots}-photos`)} className="chip">
                {entry.slots} photos
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
