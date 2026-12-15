import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FacetPage } from "@/components/facet-page";
import { Gallery } from "@/components/gallery";
import { parseCatalogQuery, queryToSearch, type RawSearchParams } from "@/lib/catalog-query";
import { translator } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { facets, listTemplates } from "@/lib/server/repo";

const RATIOS = ["9-16", "1-1", "4-5", "16-9"] as const;

export function generateStaticParams() {
  return RATIOS.map((facet) => ({ facet }));
}

function resolveFacet(facet: string) {
  const ratio = RATIOS.includes(facet as (typeof RATIOS)[number]) ? facet.replace("-", ":") : null;
  const slotMatch = /^(\d{1,2})-photos$/.exec(facet);
  if (!ratio && !slotMatch) return null;
  return { ratio, slots: slotMatch?.[1] ? Number(slotMatch[1]) : null };
}

export async function generateMetadata({ params }: { params: Promise<{ facet: string }> }): Promise<Metadata> {
  const { facet } = await params;
  const resolved = resolveFacet(facet);
  if (!resolved) return { title: "Not found" };
  const title = resolved.ratio
    ? `Alight Motion ${resolved.ratio} presets`
    : `Alight Motion presets with ${resolved.slots} photos`;
  return {
    title,
    description: `${title}: fill the photo slots with your own images and export an MP4 in the browser.`,
    alternates: { canonical: `/alight-motion/${facet}`, languages: { id: `/id/alight-motion/${facet}` } },
  };
}

export default async function AlightMotionFacet({
  params,
  searchParams,
}: {
  params: Promise<{ facet: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { facet } = await params;
  const resolved = resolveFacet(facet);
  if (!resolved) notFound();

  const locale = await getLocale();
  const t = translator(locale);
  const raw = await searchParams;
  const query = {
    ...parseCatalogQuery(raw),
    app: "alight-motion" as const,
    ...(resolved.ratio ? { ratio: resolved.ratio } : {}),
    ...(resolved.slots ? { slots: resolved.slots } : {}),
  };
  const page = listTemplates(query);
  const facetData = facets("alight-motion");
  const heading = resolved.ratio
    ? `Alight Motion ${resolved.ratio} presets`
    : `Alight Motion presets with ${resolved.slots} photos`;

  return (
    <FacetPage
      heading={heading}
      intro={`${page.counts.all} templates in the catalog. Every card opens straight into the editor with its photo slots ready.`}
      breadcrumb={[
        { href: "/alight-motion", label: "Alight Motion" },
        { href: `/alight-motion/${facet}`, label: resolved.ratio ?? `${resolved.slots} photos` },
      ]}
      chips={[
        ...facetData.ratios.map((entry) => ({
          href: `/alight-motion/${entry.ratio.replace(":", "-")}`,
          label: `${entry.ratio} · ${entry.count}`,
          active: entry.ratio === resolved.ratio,
        })),
        ...facetData.slots.map((entry) => ({
          href: `/alight-motion/${entry.slots}-photos`,
          label: `${entry.slots} photos · ${entry.count}`,
          active: entry.slots === resolved.slots,
        })),
      ]}
      locale={locale}
      gallery={<Gallery initial={page} locale={locale} query={queryToSearch(query)} emptyLabel={t("filter.empty")} />}
      otherApp={{ href: "/capcut", label: "CapCut templates" }}
    />
  );
}
