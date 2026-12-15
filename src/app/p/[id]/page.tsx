import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { localeHref } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { upstreamJson } from "@/lib/server/upstream";
import type { PackageSummary } from "@/lib/types";

export const revalidate = 300;

async function loadPackage(id: string): Promise<PackageSummary | null> {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) return null;
  try {
    return await upstreamJson<PackageSummary>(`/api/packages/${encodeURIComponent(id)}`, { ttl: 120_000, timeoutMs: 7000 });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const pkg = await loadPackage(id);
  if (!pkg) return { title: "Package not found" };
  return {
    title: pkg.title ?? `Package ${id}`,
    description: "Several versions of one template, ready for your photos.",
    alternates: { canonical: `/p/${id}`, languages: { id: `/id/p/${id}` } },
  };
}

export default async function PackagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pkg = await loadPackage(id);
  if (!pkg) notFound();
  const locale = await getLocale();
  const projects = Array.isArray(pkg.projects) ? pkg.projects : [];

  return (
    <>
      <nav aria-label="Breadcrumb" className="pt-6 text-[0.74rem] text-chalk-mute">
        <Link href={localeHref(locale, "/")} className="hover:text-chalk">
          All templates
        </Link>
        <span className="px-1.5" aria-hidden="true">
          /
        </span>
        <span className="text-chalk-dim">{pkg.title ?? `Package ${pkg.id}`}</span>
      </nav>
      <header className="pb-6 pt-3">
        <h1 className="text-[clamp(1.4rem,4vw,2rem)] font-bold leading-tight">{pkg.title ?? `Package ${pkg.id}`}</h1>
        <p className="mt-2 max-w-2xl text-[0.9rem] leading-relaxed text-chalk-dim">
          One design at {projects.length || "several"} ratios. Pick the version that matches where you post.
        </p>
      </header>
      {projects.length > 0 ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={localeHref(locale, `/t/${project.id}`)}
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-ink-700 px-3 py-2.5 transition-colors hover:border-line-strong"
              >
                <span className="truncate text-[0.85rem] text-chalk">{project.title || `Template ${project.id}`}</span>
                <span className="shrink-0 font-mono text-[0.7rem] text-chalk-mute">{project.ratio ?? ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-chalk-mute">This package has no listed projects yet.</p>
      )}
    </>
  );
}
