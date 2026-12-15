"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Locale, TemplateSummary } from "@/lib/types";
import { localeHref, translator } from "@/lib/i18n";
import { coverUrl, previewUrl, supportsAv1 } from "@/lib/media";

/**
 * A gallery card. The still is the template's own cover; the video only mounts
 * on hover or focus, so a page of 24 cards costs 24 small JPEGs, not 24 MP4s.
 */
export function TemplateCard({ template, locale }: { template: TemplateSummary; locale: Locale }) {
  const t = translator(locale);
  const [active, setActive] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [av1, setAv1] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // The source URL is decided on the client: AV1 only where it can be decoded.
  useEffect(() => {
    if (!active || src) return;
    const canAv1 = supportsAv1();
    setAv1(canAv1);
    setSrc(previewUrl(template, canAv1));
  }, [active, src, template]);

  // The video mounts with no src; start playback as soon as the src arrives,
  // otherwise the hover would swap in a poster-less element that never loads.
  useEffect(() => {
    if (!active || !src) return;
    const video = videoRef.current;
    if (video) void video.play().catch(() => undefined);
  }, [active, src]);

  const show = () => {
    setActive(true);
    const video = videoRef.current;
    if (video) void video.play().catch(() => undefined);
  };
  const hide = () => {
    setActive(false);
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
  };

  return (
    <li className="group relative">
      <Link
        href={localeHref(locale, `/t/${template.id}`)}
        className="block overflow-hidden rounded-card border border-line bg-ink-700 transition-colors duration-200 hover:border-line-strong"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        prefetch={false}
      >
        <div
          className="relative overflow-hidden bg-ink-800"
          style={{ aspectRatio: `${template.width} / ${template.height}` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl(template.id)}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-opacity duration-300"
            style={{ opacity: active ? 0 : 1 }}
          />
          {template.preview ? (
            <video
              ref={videoRef}
              src={src ?? undefined}
              muted
              loop
              playsInline
              preload="none"
              onError={() => {
                // AV1 was advertised but failed: retry once with H.264.
                if (av1) {
                  setAv1(false);
                  setSrc(previewUrl(template, false));
                }
              }}
              onCanPlay={() => {
                const video = videoRef.current;
                if (video) void video.play().catch(() => undefined);
              }}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
              style={{ opacity: active && src ? 1 : 0 }}
            />
          ) : null}
          <span className="absolute left-2 top-2 rounded-md bg-ink-900/80 px-1.5 py-0.5 font-mono text-[0.62rem] text-chalk-dim backdrop-blur">
            {template.ratio}
          </span>
          <span className="absolute right-2 top-2 rounded-md bg-ink-900/80 px-1.5 py-0.5 font-mono text-[0.62rem] text-chalk-dim backdrop-blur">
            {template.duration_s.toFixed(1)}s
          </span>
          {template.tier === "pro" ? (
            <span className="absolute bottom-2 left-2 rounded-md bg-acid px-1.5 py-0.5 text-[0.62rem] font-semibold text-ink-900">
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
