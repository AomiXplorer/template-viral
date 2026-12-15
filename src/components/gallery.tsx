"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TemplateCard } from "./template-card";
import type { CatalogPage, Locale, TemplateSummary } from "@/lib/types";

interface GalleryProps {
  initial: CatalogPage;
  locale: Locale;
  query: Record<string, string | undefined>;
  emptyLabel: string;
}

/**
 * Cursor-paginated gallery. The first page is server rendered; the rest load on
 * an intersection observer, so there is no page counter and no duplicate item
 * when the underlying catalog changes between requests.
 */
export function Gallery({ initial, locale, query, emptyLabel }: GalleryProps) {
  const [items, setItems] = useState<TemplateSummary[]>(initial.items);
  const [next, setNext] = useState<string | null>(initial.next);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setItems(initial.items);
    setNext(initial.next);
    setState("idle");
  }, [initial]);

  const loadMore = useCallback(async () => {
    if (!next || state === "loading") return;
    setState("loading");
    try {
      const params = new URLSearchParams({ ...query, cursor: next } as Record<string, string>);
      const response = await fetch(`/api/templates?${params.toString()}`, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      const page = (await response.json()) as CatalogPage;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !seen.has(item.id))];
      });
      setNext(page.next);
      setState("idle");
    } catch {
      setState("error");
    }
  }, [next, query, state]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !next) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore, next]);

  if (items.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line px-4 py-10 text-center text-sm text-chalk-mute">{emptyLabel}</p>
    );
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((template, index) => (
          <TemplateCard key={template.id} template={template} locale={locale} priority={index < 4} />
        ))}
      </ul>
      <div ref={sentinel} className="h-8" aria-hidden="true" />
      {state === "loading" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton aspect-[3/4] rounded-card" />
          ))}
        </div>
      ) : null}
      {state === "error" ? (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm text-chalk-mute">
          <span>Could not load more.</span>
          <button type="button" className="btn-quiet" onClick={() => void loadMore()}>
            Retry
          </button>
        </div>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite">
        {state === "loading" ? "Loading more templates" : `${items.length} templates shown`}
      </span>
    </>
  );
}
