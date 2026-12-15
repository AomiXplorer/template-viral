import Link from "next/link";
import { TemplatePoster } from "./template-poster";
import type { Locale, TemplateSummary } from "@/lib/types";
import { localeHref, translator } from "@/lib/i18n";

export function TemplateCard({ template, locale, priority = false }: { template: TemplateSummary; locale: Locale; priority?: boolean }) {
  const t = translator(locale);
  return (
    <li className="group relative">
      <Link
        href={localeHref(locale, `/t/${template.id}`)}
        className="block overflow-hidden rounded-card border border-line bg-ink-700 transition-colors duration-200 hover:border-line-strong"
      >
        <div className="relative overflow-hidden bg-ink-800">
          <TemplatePoster spec={template.spec} className="transition-transform duration-500 ease-swift group-hover:scale-[1.03]" />
          <span className="absolute left-2 top-2 rounded-md bg-ink-900/80 px-1.5 py-0.5 font-mono text-[0.62rem] text-chalk-dim backdrop-blur">
            {template.ratio}
          </span>
          {template.tier === "pro" ? (
            <span className="absolute right-2 top-2 rounded-md bg-acid px-1.5 py-0.5 text-[0.62rem] font-semibold text-ink-900">
              {t("card.pro")}
            </span>
          ) : null}
        </div>
        <div className="flex items-start justify-between gap-2 px-2.5 py-2">
          <p className="line-clamp-2 text-[0.82rem] font-medium leading-snug text-chalk">{template.title}</p>
          <span className="mt-0.5 shrink-0 font-mono text-[0.66rem] text-chalk-mute">
            {template.slots} {t("card.slots")}
          </span>
        </div>
      </Link>
    </li>
  );
}
