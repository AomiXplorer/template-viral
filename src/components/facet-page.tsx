import Link from "next/link";
import type { Locale } from "@/lib/types";
import { localeHref } from "@/lib/i18n";

interface FacetPageProps {
  heading: string;
  intro: string;
  breadcrumb: Array<{ href: string; label: string }>;
  chips: Array<{ href: string; label: string; active: boolean }>;
  locale: Locale;
  gallery: React.ReactNode;
  otherApp: { href: string; label: string };
}

export function FacetPage({ heading, intro, breadcrumb, chips, locale, gallery, otherApp }: FacetPageProps) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 pt-6 text-[0.74rem] text-chalk-mute">
        <Link href={localeHref(locale, "/")} className="hover:text-chalk">
          Home
        </Link>
        {breadcrumb.map((crumb) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            <span aria-hidden="true">/</span>
            <Link href={localeHref(locale, crumb.href)} className="hover:text-chalk">
              {crumb.label}
            </Link>
          </span>
        ))}
      </nav>
      <header className="pb-6 pt-3">
        <h1 className="text-[clamp(1.5rem,4.2vw,2.1rem)] font-bold leading-tight">{heading}</h1>
        <p className="mt-2 max-w-2xl text-[0.9rem] leading-relaxed text-chalk-dim">{intro}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <Link key={chip.href} href={localeHref(locale, chip.href)} className="chip" data-active={chip.active}>
              {chip.label}
            </Link>
          ))}
          <Link href={localeHref(locale, otherApp.href)} className="chip">
            {otherApp.label}
          </Link>
        </div>
      </header>
      {gallery}
    </>
  );
}
