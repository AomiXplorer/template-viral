import type { MetadataRoute } from "next";
import { env } from "@/lib/server/env";
import { listTemplates } from "@/lib/server/catalog";

const base = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");

/** Every template the source currently lists, walked page by page (max 12 pages). */
async function templateEntries(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  let next: string | undefined;
  for (let page = 0; page < 12; page += 1) {
    const result = await listTemplates({ limit: 48, next }).catch(() => null);
    if (!result) break;
    for (const item of result.items) {
      entries.push({
        url: `${base}/t/${item.id}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: { languages: { id: `${base}/id/t/${item.id}` } },
      });
    }
    if (!result.next) break;
    next = result.next;
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/alight-motion`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/capcut`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/how-it-works`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];

  const facets = ["9-16", "1-1", "4-5", "16-9", "2-photos", "3-photos", "4-photos", "5-photos", "6-photos", "7-photos"].flatMap(
    (facet) => [
      { url: `${base}/alight-motion/${facet}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
      { url: `${base}/capcut/${facet}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    ],
  );

  const localized: MetadataRoute.Sitemap = [
    { url: `${base}/id`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/id/alight-motion`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/id/capcut`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
  ];

  return [...staticRoutes, ...facets, ...(await templateEntries()), ...localized];
}
