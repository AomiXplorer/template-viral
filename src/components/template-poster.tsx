"use client";

import { useEffect, useRef } from "react";
import { renderPoster } from "@/lib/editor/render";
import type { TemplateSpec } from "@/lib/types";

/**
 * Draws the template's real first frame on a canvas, so a card shows the layout
 * it will actually produce instead of a stock image. Rendered on mount only:
 * 24 posters is cheap, 24 video files is not.
 */
export function TemplatePoster({ spec, className }: { spec: TemplateSpec; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    const draw = () => {
      if (cancelled || !ref.current) return;
      renderPoster(ref.current, spec);
    };
    // Wait a frame so the canvas has its final layout width.
    const raf = requestAnimationFrame(draw);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [spec]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={className}
      style={{ aspectRatio: `${spec.width} / ${spec.height}`, width: "100%", height: "auto", display: "block" }}
    />
  );
}
