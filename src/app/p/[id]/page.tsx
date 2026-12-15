import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TemplateCard } from "@/components/template-card";
import { localeHref } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { getMany, getPackage } from "@/lib/server/repo";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const pkg = getPackage(id);
  if (!pkg) return { title: "Package not found" };
  return {
    title: pkg.title,
    description: `${pkg.projects.length} versions of the same template, ready for your photos.`,
    alternates: { canonical: `/p/${id}`, languages: { id: `/id/p/${id}` } },
  };
}

export default async function PackagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pkg = getPackage(id);
  if (!pkg) notFound();
  const locale = await getLocale();
  const items = getMany(pkg.projects.map((project) => project.id));

  return (
    <>
      <nav aria-label="Breadcrumb" className="pt-6 text-[0.74rem] text-chalk-mute">
        <Link href={localeHref(locale, "/")} className="hover:text-chalk">
          All templates
        </Link>
        <span className="px-1.5" aria-hidden="true">
          /
        </span>
        <span className="text-chalk-dim">{pkg.title}</span>
      </nav>
      <header className="pb-6 pt-3">
        <h1 className="text-[clamp(1.4rem,4vw,2rem)] font-bold leading-tight">{pkg.title}</h1>
        <p className="mt-2 max-w-2xl text-[0.9rem] leading-relaxed text-chalk-dim">
          One design, exported at {pkg.projects.length} ratios. Pick the version that matches where you post; the timeline and
          photo order stay the same.
        </p>
      </header>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((template) => (
          <TemplateCard key={template.id} template={template} locale={locale} />
        ))}
      </ul>
    </>
  );
}
