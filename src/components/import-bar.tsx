"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ImportJob, Locale, ResolveResult, ResolvedPreset } from "@/lib/types";
import { localeHref, translator } from "@/lib/i18n";

type Phase = "idle" | "resolving" | "importing" | "done";

/**
 * The link box. Two upstream paths, tried in order:
 *   1. /api/resolve-link scans a TikTok/YouTube post and returns the templates
 *      shared in it (bio, description, comments).
 *   2. /api/imports queues a full import for CapCut / Alight Motion links and is
 *      polled until the job settles.
 * Whichever answers first wins; the other's error is only shown if both fail.
 */
export function ImportBar({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const t = translator(locale);
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [resolved, setResolved] = useState<ResolveResult | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = phase === "resolving" || phase === "importing";

  const pollJob = async (id: string) => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await fetch(`/api/imports/${id}`, { cache: "no-store" });
      if (!response.ok) return null;
      const { job: current } = (await response.json()) as { job: ImportJob };
      setJob(current);
      const templateId = current.template ?? current.template_id;
      if (templateId) return String(templateId);
      if (current.status === "failed") throw new Error(current.error || t("import.failed"));
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
    return null;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = url.trim();
    if (!value || busy) return;
    setError(null);
    setResolved(null);
    setJob(null);
    setPhase("resolving");

    let resolveError: string | null = null;
    try {
      const response = await fetch("/api/resolve-link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      const payload = (await response.json()) as ResolveResult & { message?: string };
      if (response.ok && payload.post) {
        setResolved(payload);
        setPhase("done");
        return;
      }
      resolveError = payload.message ?? (payload as { error?: string }).error ?? null;
    } catch {
      resolveError = t("import.failed");
    }

    setPhase("importing");
    try {
      const response = await fetch("/api/imports", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ url: value }),
      });
      const payload = (await response.json()) as { job?: ImportJob; message?: string };
      if (!response.ok || !payload.job) {
        setError(payload.message ?? resolveError ?? t("import.failed"));
        return;
      }
      setJob(payload.job);
      const templateId = await pollJob(payload.job.id);
      if (templateId) {
        router.push(localeHref(locale, `/t/${templateId}`));
        return;
      }
      setError(resolveError ?? t("import.noPresets"));
    } catch (caught) {
      setError((caught as Error).message || t("import.failed"));
    } finally {
      setPhase((current) => (current === "done" ? current : "idle"));
    }
  };

  /**
   * Where an "Open" goes. Only a published catalog template can be opened here;
   * a pending preset 404s upstream, so it opens on Alight Motion / CapCut instead.
   */
  const presetTarget = (preset: ResolvedPreset): { href: string; external: boolean; label: string } | null => {
    const existing = preset.existing_template;
    if (existing?.id && existing.status !== "pending") {
      return { href: localeHref(locale, `/t/${existing.id}`), external: false, label: t("import.open") };
    }
    const external = preset.link ?? preset.raw_url ?? preset.url ?? null;
    if (external) {
      const app = preset.app === "capcut" ? "CapCut" : "Alight Motion";
      return { href: external, external: true, label: `${t("import.openIn")} ${app}` };
    }
    if (existing?.id) return { href: localeHref(locale, `/t/${existing.id}`), external: false, label: t("import.open") };
    return null;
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
          {busy ? (phase === "importing" ? t("import.importing") : t("import.resolving")) : t("import.action")}
        </button>
      </form>

      {busy ? (
        <div className="mt-2 flex items-center gap-2 text-[0.75rem] text-chalk-mute">
          <span className="h-1.5 w-1.5 animate-pulseRing rounded-full bg-acid" />
          <span>
            {phase === "importing" ? t("import.importing") : t("import.resolving")}
            {job?.progress ? ` · ${Math.round(Number(job.progress) * 100)}%` : ""}
          </span>
        </div>
      ) : null}

      {resolved?.post ? (
        <div className="mt-3 space-y-3">
          <div className="flex items-start gap-3 rounded-lg border border-line bg-ink-800 p-2">
            {resolved.post.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolved.post.cover} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
            ) : null}
            <div className="min-w-0">
              <p className="truncate text-[0.8rem] font-medium text-chalk">{resolved.post.title || resolved.post.url}</p>
              <p className="truncate font-mono text-[0.68rem] text-chalk-mute">
                {resolved.post.platform}
                {resolved.post.author ? ` · ${resolved.post.author}` : ""}
              </p>
            </div>
          </div>

          {resolved.presets.length > 0 ? (
            <ul className="space-y-2">
              {resolved.presets.map((preset, index) => {
                const target = presetTarget(preset);
                const ratio = preset.ratio ?? preset.existing_template?.ratio ?? null;
                const pending = preset.existing_template?.status === "pending";
                const body = (
                  <div className="rounded-lg border border-line bg-ink-700 px-3 py-2 transition-colors hover:border-line-strong">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[0.8rem] text-chalk">{preset.title || preset.id || `Preset ${index + 1}`}</p>
                        <p className="mt-0.5 font-mono text-[0.66rem] text-chalk-mute">
                          {[preset.app, ratio, preset.label].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      {target ? (
                        <span className="shrink-0 text-[0.72rem] text-acid">{target.label}</span>
                      ) : null}
                    </div>
                    {preset.snippet ? (
                      <p className="mt-1 truncate text-[0.68rem] text-chalk-faint">{preset.snippet}</p>
                    ) : null}
                    {pending && target?.external ? (
                      <p className="mt-1 text-[0.68rem] leading-relaxed text-chalk-mute">{t("import.pending")}</p>
                    ) : null}
                  </div>
                );
                const key = `${preset.id ?? preset.title ?? index}`;
                return (
                  <li key={key}>
                    {target ? (
                      <a
                        href={target.href}
                        {...(target.external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
                      >
                        {body}
                      </a>
                    ) : (
                      body
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[0.76rem] leading-relaxed text-chalk-mute">{t("import.noPresets")}</p>
          )}

          {resolved.external_links.length > 0 ? (
            <div>
              <p className="label mb-1.5">{t("import.files")}</p>
              <ul className="space-y-1.5">
                {resolved.external_links.slice(0, 5).map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-ink-800 px-2.5 py-1.5 text-[0.74rem] text-chalk-dim transition-colors hover:border-line-strong"
                    >
                      <span className="truncate">{link.host_label || link.url}</span>
                      <span className="shrink-0 text-[0.68rem] text-acid">{t("import.open")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-[0.75rem] leading-relaxed text-flare">
          {error}
        </p>
      ) : null}
    </div>
  );
}
