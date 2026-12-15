import type { MetadataRoute } from "next";
import { env } from "@/lib/server/env";
import { allIds, listPackages } from "@/lib/server/repo";

const base = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/alight-motion`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/capcut`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/how-it-works`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];

  const facets = ["9-16", "1-1", "4-5", "16-9", "2-photos", "3-photos", "4-photos", "5-photos", "6-photos"].flatMap((facet) => [
    { url: `${base}/alight-motion/${facet}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
    { url: `${base}/capcut/${facet}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 },
  ]);

  const templates = allIds().map((id) => ({
    url: `${base}/t/${id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.8,
    alternates: { languages: { id: `${base}/id/t/${id}` } },
  }));

  const packages = listPackages().map((pkg) => ({
    url: `${base}/p/${pkg.id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

  // Indonesian mirrors of the top-level pages.
  const localized: MetadataRoute.Sitemap = [
    { url: `${base}/id`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/id/alight-motion`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/id/capcut`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
  ];

  return [...staticRoutes, ...facets, ...templates, ...packages, ...localized];
}
