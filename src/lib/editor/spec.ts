/**
 * Builds a local render spec from a real template's metadata.
 *
 * The upstream project files (the actual Alight Motion scene) are not public, so
 * this is not their renderer: it is a photo collage that honours the template's
 * own numbers — slot count, aspect ratio and duration — so the export matches the
 * shape the user picked. The layout is deterministic per template id, so the same
 * template always looks the same.
 */
import type { TemplateSummary } from "../types";
import type { MotionKind, SlotLayer, TemplateLayer, TemplateSpec } from "./types";

const PALETTES: Array<TemplateSpec["palette"]> = [
  { bg: "#09090a", tint: "#1b2130", accent: "#d7ff3a", ink: "#f4f4f5" },
  { bg: "#0b0a09", tint: "#2a1c14", accent: "#ffb35c", ink: "#fdf6ee" },
  { bg: "#08090c", tint: "#14232b", accent: "#5ef2c0", ink: "#eef7f4" },
  { bg: "#0a080c", tint: "#241a2c", accent: "#c9a0ff", ink: "#f6f2ff" },
  { bg: "#090b0a", tint: "#1a2a1f", accent: "#a8ff6a", ink: "#f2fbf4" },
];

const MOTIONS: MotionKind[] = ["kenburns", "push-in", "zoom-out", "slide-up", "slide-left", "pan-right", "sway", "iris"];

/** Stable 32-bit hash so layout choices do not change between requests. */
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const GAP = 0.018;
const PAD = 0.022;

/** Slot geometry for a given photo count, in normalised coordinates. */
export function layoutFor(slots: number): Rect[] {
  const inner = { x: PAD, y: PAD, w: 1 - PAD * 2, h: 1 - PAD * 2 };
  const grid = (cols: number, rows: number): Rect[] => {
    const cellW = (inner.w - GAP * (cols - 1)) / cols;
    const cellH = (inner.h - GAP * (rows - 1)) / rows;
    const rects: Rect[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        rects.push({ x: inner.x + col * (cellW + GAP), y: inner.y + row * (cellH + GAP), w: cellW, h: cellH });
      }
    }
    return rects;
  };

  switch (slots) {
    case 1:
      return grid(1, 1);
    case 2:
      return grid(1, 2);
    case 3: {
      // One tall feature on the left, two stacked on the right.
      const wide = inner.w * 0.62;
      const narrow = inner.w - wide - GAP;
      const half = (inner.h - GAP) / 2;
      return [
        { x: inner.x, y: inner.y, w: wide, h: inner.h },
        { x: inner.x + wide + GAP, y: inner.y, w: narrow, h: half },
        { x: inner.x + wide + GAP, y: inner.y + half + GAP, w: narrow, h: half },
      ];
    }
    case 4:
      return grid(2, 2);
    case 5: {
      const top = grid(2, 1)[0]!;
      const rest = grid(3, 1).map((rect) => ({ ...rect, y: inner.y + top.h + GAP, h: inner.h - top.h - GAP }));
      return [
        { ...top, w: (inner.w - GAP) / 2, h: inner.h * 0.46 },
        { ...top, x: inner.x + (inner.w - GAP) / 2 + GAP, w: (inner.w - GAP) / 2, h: inner.h * 0.46 },
        ...rest,
      ];
    }
    case 6:
      return grid(2, 3);
    case 7:
    case 8: {
      const rects = grid(3, Math.ceil(slots / 3));
      return rects.slice(0, slots);
    }
    default: {
      const cols = slots > 12 ? 4 : 3;
      return grid(cols, Math.ceil(slots / cols)).slice(0, slots);
    }
  }
}

export function specFromTemplate(template: TemplateSummary): TemplateSpec {
  const seed = hash(String(template.id));
  const palette = PALETTES[seed % PALETTES.length]!;
  const slots = Math.max(1, Math.min(24, template.slots || 1));
  const duration = Math.max(2, template.duration_s || 8);
  const rects = layoutFor(slots);

  // Each photo gets its own window; windows overlap slightly so the cut feels
  // continuous rather than stepped.
  const perSlot = duration / slots;
  const overlap = Math.min(perSlot * 0.35, 0.6);

  const layers: TemplateLayer[] = rects.map((rect, index) => {
    const motion = MOTIONS[(seed + index * 7) % MOTIONS.length]!;
    const layer: SlotLayer = {
      kind: "slot",
      slot: index,
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      radius: 0.035,
      motion,
      from: Math.max(0, index * perSlot - overlap * 0.5),
      to: Math.min(duration, index * perSlot + perSlot + overlap * 0.5),
      fade: Math.min(0.5, perSlot * 0.4),
    };
    return layer;
  });

  // A thin accent rule under the first row gives the collage an edge.
  layers.push({
    kind: "bar",
    x: PAD,
    y: 1 - PAD * 0.55,
    w: 0.18,
    h: 0.006,
    color: palette.accent,
    from: 0,
    to: duration,
    fade: 0.4,
  });

  return {
    id: String(template.id),
    title: template.title || "Template",
    ratio: template.ratio,
    width: template.width,
    height: template.height,
    duration,
    slots,
    palette,
    layers,
    fx: { vignette: true, grain: true, scanlines: false, letterbox: false },
  };
}
