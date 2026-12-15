import Link from "next/link";
import type { Locale } from "@/lib/types";
import { localeHref, translator } from "@/lib/i18n";

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const pages = [
    { href: "/alight-motion", label: t("nav.alight") },
    { href: "/capcut", label: t("nav.capcut") },
    { href: "/how-it-works", label: t("nav.how") },
  ];
  const legal = [
    { href: "/privacy", label: t("nav.privacy") },
    { href: "/terms", label: t("nav.terms") },
  ];

  return (
    <footer className="border-t border-line">
      <div className="shell grid gap-8 py-10 sm:grid-cols-3">
        <div>
          <p className="text-sm font-semibold">Template Viral</p>
          <p className="mt-2 max-w-xs text-[0.8rem] leading-relaxed text-chalk-mute">{t("footer.note")}</p>
        </div>
        <div>
          <p className="label mb-3">{t("footer.pages")}</p>
          <ul className="space-y-2">
            {pages.map((item) => (
              <li key={item.href}>
                <Link href={localeHref(locale, item.href)} className="text-[0.82rem] text-chalk-dim hover:text-chalk">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label mb-3">{t("footer.legal")}</p>
          <ul className="space-y-2">
            {legal.map((item) => (
              <li key={item.href}>
                <Link href={localeHref(locale, item.href)} className="text-[0.82rem] text-chalk-dim hover:text-chalk">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="shell flex flex-wrap items-center justify-between gap-2 border-t border-line py-5 text-[0.72rem] text-chalk-faint">
        <span>© {new Date().getFullYear()} Template Viral</span>
        <span className="font-mono">renders locally · no upload</span>
      </div>
    </footer>
  );
}
