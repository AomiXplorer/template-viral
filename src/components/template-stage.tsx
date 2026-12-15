"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderFrame, type FrameImage } from "@/lib/editor/render";
import { downloadBlob, exportVideo, slugify, type ExportProgress, type ExportResult } from "@/lib/editor/export";
import { specFromTemplate } from "@/lib/editor/spec";
import { coverUrl, previewUrl, supportsAv1 } from "@/lib/media";
import type { Locale, TemplateDetail } from "@/lib/types";
import { translator } from "@/lib/i18n";

interface Slot {
  index: number;
  bitmap: ImageBitmap | null;
  name: string;
  url: string | null;
}

const emptySlots = (count: number): Slot[] =>
  Array.from({ length: count }, (_, index) => ({ index, bitmap: null, name: "", url: null }));

/**
 * Two things live here, and they are deliberately separate:
 *
 *  1. The template as the source renders it (their MP4, streamed through us).
 *  2. A local photo render that honours the template's slot count, ratio and
 *     duration, so the user can put their own photos in a real MP4 today.
 *
 * Mixing them would be dishonest: the upstream project files are not public, so
 * a "your photos in their scene" export is not something we can claim.
 */
export function TemplateStage({ detail, locale }: { detail: TemplateDetail; locale: Locale }) {
  const t = translator(locale);
  const spec = useMemo(() => specFromTemplate(detail), [detail]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [slots, setSlots] = useState<Slot[]>(() => emptySlots(spec.slots));
  const [exporting, setExporting] = useState<ExportProgress | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewAv1, setPreviewAv1] = useState(false);

  // Pick the codec after mount: an unsupported source would silently not play.
  useEffect(() => {
    const canAv1 = supportsAv1();
    setPreviewAv1(canAv1);
    setPreviewSrc(previewUrl(detail, canAv1));
  }, [detail]);

  const images = useMemo<FrameImage[]>(() => slots.map((slot) => slot.bitmap), [slots]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cap = 900;
    const scale = Math.min(1, cap / Math.max(spec.width, spec.height));
    canvas.width = Math.round((spec.width * scale) / 2) * 2;
    canvas.height = Math.round((spec.height * scale) / 2) * 2;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx) renderFrame({ ctx, spec, images, time: spec.duration * 0.22, poster: true });
  }, [spec, images]);

  const assignFile = useCallback(async (index: number, file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("That file is not an image.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("Keep photos under 25 MB so the export stays fast.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      setSlots((current) => {
        const next = [...current];
        const previous = next[index];
        if (previous) {
          previous.bitmap?.close();
          if (previous.url) URL.revokeObjectURL(previous.url);
        }
        next[index] = { index, bitmap, name: file.name, url: URL.createObjectURL(file) };
        return next;
      });
      setError(null);
      setResult(null);
    } catch {
      setError("That image could not be decoded. Try a JPG or PNG.");
    }
  }, []);

  const clearSlot = (index: number) => {
    setSlots((current) => {
      const next = [...current];
      const previous = next[index];
      if (previous) {
        previous.bitmap?.close();
        if (previous.url) URL.revokeObjectURL(previous.url);
      }
      next[index] = { index, bitmap: null, name: "", url: null };
      return next;
    });
    setResult(null);
  };

  const startExport = async () => {
    if (slots.every((slot) => !slot.bitmap)) {
      setError(t("editor.needPhotos"));
      return;
    }
    setError(null);
    setResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const exported = await exportVideo({
        spec,
        images,
        fps: 30,
        signal: controller.signal,
        onProgress: (state) => setExporting(state),
      });
      setResult(exported);
    } catch (caught) {
      if ((caught as Error).name === "AbortError") setError(null);
      else setError((caught as Error).message || "The export failed. Try fewer or smaller photos.");
    } finally {
      setExporting(null);
      abortRef.current = null;
    }
  };

  const filled = slots.filter((slot) => slot.bitmap).length;
  const progressPercent = exporting ? Math.round(exporting.progress * 100) : 0;

  return (
    <div className="space-y-6">
      <section className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-2">
          <div className="panel overflow-hidden">
            <video
              src={previewSrc ?? undefined}
              poster={coverUrl(detail.id, false)}
              onError={() => {
                if (previewAv1) {
                  setPreviewAv1(false);
                  setPreviewSrc(previewUrl(detail, false));
                }
              }}
              controls
              loop
              muted
              autoPlay
              playsInline
              preload="metadata"
              className="block h-auto w-full"
              style={{ aspectRatio: `${detail.width} / ${detail.height}` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              className="btn-ghost"
              href={`/api/t/${encodeURIComponent(detail.id)}/preview?download=1`}
              download={`template-${detail.id}.mp4`}
            >
              {t("editor.downloadPreview")}
            </a>
            <span className="font-mono text-[0.7rem] text-chalk-mute">{t("editor.sourceRender")}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 self-start sm:grid-cols-4 lg:grid-cols-2">
          {[
            { label: t("editor.aspect"), value: detail.ratio },
            { label: t("editor.duration"), value: `${detail.duration_s.toFixed(1)}s` },
            { label: t("editor.slotsLabel"), value: String(detail.slots) },
            { label: t("editor.app"), value: detail.app === "capcut" ? "CapCut" : "Alight Motion" },
          ].map((item) => (
            <div key={item.label} className="panel px-3 py-2">
              <p className="label">{item.label}</p>
              <p className="mt-0.5 font-mono text-[0.85rem] text-chalk">{item.value}</p>
            </div>
          ))}
          {detail.author ? (
            <div className="panel col-span-2 px-3 py-2 sm:col-span-4 lg:col-span-2">
              <p className="label">{t("editor.author")}</p>
              <p className="mt-0.5 truncate text-[0.85rem] text-chalk">{detail.author}</p>
            </div>
          ) : null}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t("editor.myRender")}</h2>
            <span className="font-mono text-[0.7rem] text-chalk-mute">
              {filled}/{spec.slots}
            </span>
          </div>
          <div className="panel overflow-hidden">
            <canvas
              ref={canvasRef}
              className="mx-auto block h-auto w-full max-w-[min(100%,24rem)]"
              style={{ aspectRatio: `${spec.width} / ${spec.height}` }}
              aria-label={`${detail.title} photo render preview`}
              role="img"
            />
          </div>
          <p className="text-[0.74rem] leading-relaxed text-chalk-faint">{t("editor.renderNote")}</p>
        </div>

        <aside className="space-y-4">
          <div className="panel p-3">
            <h2 className="mb-2 text-sm font-semibold">{t("editor.slots")}</h2>
            <ul className="max-h-[22rem] space-y-2 overflow-y-auto pr-1">
              {slots.map((slot) => (
                <li key={slot.index} className="flex items-center gap-2 rounded-lg border border-line bg-ink-800 p-1.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-ink-600 font-mono text-[0.7rem] text-chalk-mute">
                    {slot.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={slot.url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      slot.index + 1
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.76rem] text-chalk-dim">{slot.name || `${t("editor.slot")} ${slot.index + 1}`}</p>
                    <div className="mt-0.5 flex gap-2 text-[0.7rem]">
                      <label className="cursor-pointer text-acid hover:underline">
                        {slot.bitmap ? t("editor.replace") : t("editor.add")}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void assignFile(slot.index, file);
                            event.target.value = "";
                          }}
                        />
                      </label>
                      {slot.bitmap ? (
                        <button type="button" className="text-chalk-mute hover:text-flare" onClick={() => clearSlot(slot.index)}>
                          {t("editor.clear")}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel p-3">
            {exporting ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[0.76rem] text-chalk-dim">
                  <span>{t("editor.exporting")}</span>
                  <span className="font-mono">{progressPercent}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-ink-500">
                  <div className="h-full rounded-full bg-acid transition-[width] duration-150" style={{ width: `${progressPercent}%` }} />
                </div>
                <button type="button" className="btn-quiet w-full" onClick={() => abortRef.current?.abort()}>
                  {t("editor.cancel")}
                </button>
              </div>
            ) : (
              <button type="button" className="btn-primary w-full" onClick={() => void startExport()}>
                {t("editor.export")}
              </button>
            )}

            {result ? (
              <div className="mt-3 space-y-2">
                <p className="text-[0.78rem] text-chalk-dim">
                  {t("editor.ready")} · <span className="font-mono">{result.extension.toUpperCase()}</span> ·{" "}
                  <span className="font-mono">{(result.blob.size / 1024 / 1024).toFixed(1)} MB</span>
                </p>
                <video src={URL.createObjectURL(result.blob)} controls playsInline className="w-full rounded-lg border border-line" />
                <button
                  type="button"
                  className="btn-primary w-full"
                  onClick={() => downloadBlob(result.blob, `${slugify(detail.title)}.${result.extension}`)}
                >
                  {t("editor.download")}
                </button>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="mt-2 text-[0.75rem] leading-relaxed text-flare">
                {error}
              </p>
            ) : null}
          </div>
        </aside>
      </section>
    </div>
  );
}
