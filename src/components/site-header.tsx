import Link from "next/link";
import type { Locale } from "@/lib/types";
import { localeHref, translator } from "@/lib/i18n";

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const nav = [
    { href: "/", label: t("nav.all") },
    { href: "/alight-motion", label: t("nav.alight") },
    { href: "/capcut", label: t("nav.capcut") },
    { href: "/how-it-works", label: t("nav.how") },
    { href: "/privacy", label: t("nav.privacy") },
    { href: "/terms", label: t("nav.terms") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink-900/85 backdrop-blur-md">
      <div className="shell flex h-14 items-center gap-3">
        <Link href={localeHref(locale, "/")} className="flex shrink-0 items-center gap-2" aria-label="Template Viral, home">
          <span className="grid h-6 w-6 place-items-center rounded-[7px] bg-acid text-[0.7rem] font-bold text-ink-900">TV</span>
          <span className="hidden text-[0.9rem] font-semibold tracking-tight sm:inline">Template Viral</span>
        </Link>

        <nav aria-label="Main navigation" className="flex flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={localeHref(locale, item.href)}
              className="shrink-0 rounded-md px-2.5 py-1.5 text-[0.8rem] font-medium text-chalk-dim transition-colors hover:bg-ink-600 hover:text-chalk"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link
          href={localeHref(locale, locale === "id" ? "/" : "/id")}
          hrefLang={locale === "id" ? "en" : "id"}
          className="shrink-0 rounded-md border border-line px-2.5 py-1.5 text-[0.78rem] font-medium text-chalk-dim transition-colors hover:text-chalk"
        >
          {t("nav.lang")}
        </Link>
      </div>
    </header>
  );
}
