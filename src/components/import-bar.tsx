"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ImportJob, Locale } from "@/lib/types";
import { localeHref, translator } from "@/lib/i18n";

export function ImportBar({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const t = translator(locale);
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [job, setJob] = useState<ImportJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    setJob(null);
    try {
      const response = await fetch("/api/imports", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          // Retrying this exact submit must not start a second import.
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ url: url.trim() }),
      });
      const payload = (await response.json()) as { job?: ImportJob; message?: string };
      if (!response.ok || !payload.job) {
        setError(payload.message ?? "That link could not be read.");
        return;
      }
      setJob(payload.job);
      await poll(payload.job.id);
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const poll = async (id: string) => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await fetch(`/api/imports/${id}`, { cache: "no-store" });
      if (!response.ok) break;
      const { job: current } = (await response.json()) as { job: ImportJob };
      setJob(current);
      if (current.status === "ready" && current.templateId) {
        router.push(localeHref(locale, `/t/${current.templateId}`));
        return;
      }
      if (current.status === "failed") {
        setError(current.error ?? t("import.failed"));
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  };

  return (
    <div className={compact ? "" : "panel p-4"}>
      {!compact ? <h2 className="mb-1 text-sm font-semibold">{t("import.title")}</h2> : null}
      {!compact ? <p className="mb-3 text-[0.8rem] leading-relaxed text-chalk-mute">{t("home.importHelp")}</p> : null}
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder={t("import.placeholder")}
          aria-label={t("import.title")}
          inputMode="url"
          className="min-w-0 flex-1 rounded-lg border border-line bg-ink-800 px-3 py-2.5 text-sm placeholder:text-chalk-faint focus:border-acid/50"
        />
        <button type="submit" className="btn-primary shrink-0" disabled={busy || url.trim().length === 0}>
          {busy ? t("import.resolving") : t("import.action")}
        </button>
      </form>
      {job ? (
        <div className="mt-2 flex items-center gap-2 text-[0.75rem] text-chalk-mute">
          <span className="h-1.5 w-1.5 rounded-full bg-acid animate-pulseRing" />
          <span>
            {job.status === "ready" ? t("import.ready") : t("import.resolving")} · {Math.round(job.progress * 100)}%
          </span>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-[0.75rem] text-flare">
          {error}
        </p>
      ) : null}
    </div>
  );
}
