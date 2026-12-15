"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Locale } from "@/lib/types";
import { translator } from "@/lib/i18n";

interface FilterBarProps {
  locale: Locale;
  basePath: string;
  ratios: Array<{ ratio: string; count: number }>;
  slots: Array<{ slots: number; count: number }>;
}

const SORTS = ["newest", "views", "duration", "slots"] as const;

export function FilterBar({ locale, basePath, ratios, slots }: FilterBarProps) {
  const t = translator(locale);
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [term, setTerm] = useState(params.get("q") ?? "");

  useEffect(() => {
    setTerm(params.get("q") ?? "");
  }, [params]);

  const push = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    next.delete("cursor");
    const query = next.toString();
    startTransition(() => router.push(query ? `${basePath}?${query}` : basePath, { scroll: false }));
  };

  const active = (key: string, value: string) => (params.get(key) ?? "") === value;

  return (
    <div className={`space-y-3 ${pending ? "opacity-70" : ""} transition-opacity`}>
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          push({ q: term.trim() || null });
        }}
        role="search"
      >
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={t("filter.search")}
          aria-label={t("filter.search")}
          className="w-full rounded-lg border border-line bg-ink-700 px-3 py-2.5 text-sm text-chalk placeholder:text-chalk-faint focus:border-acid/50"
          maxLength={80}
          enterKeyHint="search"
        />
        {term ? (
          <button
            type="button"
            onClick={() => {
              setTerm("");
              push({ q: null });
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs text-chalk-mute hover:text-chalk"
          >
            ✕
          </button>
        ) : null}
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className="chip" data-active={!params.get("ratio")} onClick={() => push({ ratio: null })}>
          {t("filter.all")}
        </button>
        {ratios.map((entry) => (
          <button
            key={entry.ratio}
            type="button"
            className="chip"
            data-active={active("ratio", entry.ratio)}
            onClick={() => push({ ratio: entry.ratio })}
          >
            {entry.ratio}
            <span className="font-mono text-[0.66rem] text-chalk-faint">{entry.count}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="label mr-1">{t("filter.slots")}</span>
        <button type="button" className="chip" data-active={!params.get("slots")} onClick={() => push({ slots: null })}>
          {t("filter.all")}
        </button>
        {slots.map((entry) => (
          <button
            key={entry.slots}
            type="button"
            className="chip"
            data-active={active("slots", String(entry.slots))}
            onClick={() => push({ slots: String(entry.slots) })}
          >
            {entry.slots}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="label mr-1">{t("filter.sort")}</span>
        {SORTS.map((sort) => (
          <button
            key={sort}
            type="button"
            className="chip"
            data-active={(params.get("sort") ?? "newest") === sort}
            onClick={() => push({ sort })}
          >
            {t(`filter.sort.${sort}` as never)}
          </button>
        ))}
      </div>
    </div>
  );
}
