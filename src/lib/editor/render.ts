/**
 * The renderer. A template is pure data (normalised layers + a time window), and
 * this module turns that data into one canvas frame for a given time. The editor
 * preview and the exporter both call `renderFrame`, which is why what you see is
 * exactly what gets encoded.
 */
import type { MotionKind, SlotLayer, TemplateLayer, TemplateSpec } from "../types";

export type FrameImage = CanvasImageSource | null;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const easeOutExpo = (p: number) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));

export function layerWindow(layer: TemplateLayer, time: number): { active: boolean; p: number; alpha: number } {
  const span = Math.max(0.001, layer.to - layer.from);
  if (time < layer.from || time > layer.to) return { active: false, p: 0, alpha: 0 };
  const p = clamp01((time - layer.from) / span);
  const fade = layer.fade ?? 0.2;
  const fadeSeconds = Math.max(0.001, fade);
  const inAlpha = clamp01((time - layer.from) / fadeSeconds);
  const outAlpha = clamp01((layer.to - time) / fadeSeconds);
  return { active: true, p, alpha: Math.min(inAlpha, outAlpha) };
}

function motionTransform(motion: MotionKind, p: number, w: number, h: number) {
  const eased = easeInOutCubic(p);
  switch (motion) {
    case "kenburns":
      return { scale: 1.02 + 0.1 * eased, dx: (eased - 0.5) * w * 0.03, dy: (eased - 0.5) * h * 0.02, rotate: 0, sx: 1, clip: 1 };
    case "push-in":
      return { scale: 1 + 0.16 * eased, dx: 0, dy: 0, rotate: 0, sx: 1, clip: 1 };
    case "zoom-out":
      return { scale: 1.16 - 0.16 * eased, dx: 0, dy: 0, rotate: 0, sx: 1, clip: 1 };
    case "slide-left":
      return { scale: 1.04, dx: (1 - easeOutCubic(p)) * w * 0.32, dy: 0, rotate: 0, sx: 1, clip: 1 };
    case "slide-up":
      return { scale: 1.04, dx: 0, dy: (1 - easeOutCubic(p)) * h * 0.32, rotate: 0, sx: 1, clip: 1 };
    case "flip":
      return { scale: 1.02, dx: 0, dy: 0, rotate: 0, sx: 0.18 + 0.82 * easeOutExpo(Math.min(1, p / 0.45)), clip: 1 };
    case "rotate":
      return { scale: 1.03, dx: 0, dy: 0, rotate: -7 + 14 * eased, sx: 1, clip: 1 };
    case "iris":
      return { scale: 1.02, dx: 0, dy: 0, rotate: 0, sx: 1, clip: 0.12 + 0.88 * easeOutCubic(Math.min(1, p / 0.7)) };
    case "sway":
      return { scale: 1.05, dx: Math.sin(p * Math.PI * 2) * w * 0.04, dy: Math.cos(p * Math.PI * 2) * h * 0.02, rotate: Math.sin(p * Math.PI * 2) * 1.2, sx: 1, clip: 1 };
    case "strobe":
      return { scale: 1.06 - 0.06 * p, dx: 0, dy: 0, rotate: 0, sx: 1, clip: 1 };
    case "pan-right":
      return { scale: 1.14, dx: (eased - 0.5) * w * 0.14, dy: 0, rotate: 0, sx: 1, clip: 1 };
    default:
      return { scale: 1, dx: 0, dy: 0, rotate: 0, sx: 1, clip: 1 };
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (radius <= 0.5) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** object-fit: cover, clipped to the layer rect. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width?: number; height?: number },
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = Number((image as { width?: number }).width ?? (image as { videoWidth?: number }).videoWidth ?? 0);
  const ih = Number((image as { height?: number }).height ?? (image as { videoHeight?: number }).videoHeight ?? 0);
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, index: number, accent: string) {
  const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
  gradient.addColorStop(0, "rgba(255,255,255,0.10)");
  gradient.addColorStop(1, "rgba(255,255,255,0.03)");
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = Math.max(1, w * 0.004);
  ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  ctx.fillStyle = accent;
  ctx.globalAlpha *= 0.85;
  ctx.font = `600 ${Math.round(Math.min(w, h) * 0.16)}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(index + 1), x + w / 2, y + h / 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

let noiseTile: HTMLCanvasElement | null = null;
function getNoiseTile(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (noiseTile) return noiseTile;
  const tile = document.createElement("canvas");
  tile.width = 128;
  tile.height = 128;
  const tileCtx = tile.getContext("2d");
  if (!tileCtx) return null;
  const data = tileCtx.createImageData(128, 128);
  for (let i = 0; i < data.data.length; i += 4) {
    const value = 120 + Math.random() * 135;
    data.data[i] = value;
    data.data[i + 1] = value;
    data.data[i + 2] = value;
    data.data[i + 3] = 26;
  }
  tileCtx.putImageData(data, 0, 0);
  noiseTile = tile;
  return tile;
}

export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  spec: TemplateSpec;
  images: FrameImage[];
  time: number;
  /** Poster mode skips the grain jitter so screenshots are deterministic. */
  poster?: boolean;
}

export function renderFrame({ ctx, spec, images, time, poster = false }: RenderContext) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // Backdrop: a soft two-stop wash built from the template palette.
  const backdrop = ctx.createLinearGradient(0, 0, W * 0.4, H);
  backdrop.addColorStop(0, spec.palette.tint);
  backdrop.addColorStop(1, spec.palette.bg);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, W, H);

  for (const layer of spec.layers) {
    const { active, p, alpha } = layerWindow(layer, time);
    if (!active || alpha <= 0.001) continue;
    ctx.save();
    ctx.globalAlpha = alpha;

    if (layer.kind === "slot") {
      drawSlotLayer(ctx, spec, layer, images[layer.slot] ?? null, p, W, H);
    } else if (layer.kind === "bar") {
      const x = layer.x * W;
      const y = layer.y * H;
      const w = layer.w * W;
      const h = Math.max(2, layer.h * H);
      ctx.translate(x + w / 2, y + h / 2);
      if (layer.rotate) ctx.rotate((layer.rotate * Math.PI) / 180);
      ctx.fillStyle = layer.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    } else {
      const size = Math.max(8, layer.size * W);
      ctx.fillStyle = layer.color;
      ctx.textAlign = layer.align ?? "left";
      ctx.textBaseline = "alphabetic";
      const weight = layer.weight ?? 600;
      ctx.font = `${weight} ${Math.round(size)}px "Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif`;
      const text = layer.text;
      const x = layer.x * W;
      const y = layer.y * H;
      if (layer.tracking) {
        // Manual tracking for engines that do not support ctx.letterSpacing.
        const spacing = layer.tracking * size;
        const width = ctx.measureText(text).width + spacing * (text.length - 1);
        let cursor = ctx.textAlign === "center" ? x - width / 2 : ctx.textAlign === "right" ? x - width : x;
        for (const char of text) {
          ctx.fillText(char, cursor, y);
          cursor += ctx.measureText(char).width + spacing;
        }
      } else {
        ctx.fillText(text, x, y);
      }
    }
    ctx.restore();
  }

  // Post effects. Cheap, deterministic, and applied last so they cover everything.
  if (spec.fx.letterbox) {
    const bar = H * 0.12;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
  }
  if (spec.fx.scanlines) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#000";
    for (let y = 0; y < H; y += Math.max(3, Math.round(H / 260))) ctx.fillRect(0, y, W, 1);
    ctx.restore();
  }
  if (spec.fx.vignette) {
    const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }
  if (spec.fx.grain) {
    const tile = getNoiseTile();
    if (tile) {
      ctx.save();
      ctx.globalAlpha = 0.06;
      const offset = poster ? 0 : Math.floor(time * 24) % 128;
      const pattern = ctx.createPattern(tile, "repeat");
      if (pattern) {
        ctx.translate(-offset, -offset);
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W + 128, H + 128);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawSlotLayer(
  ctx: CanvasRenderingContext2D,
  spec: TemplateSpec,
  layer: SlotLayer,
  image: FrameImage,
  p: number,
  W: number,
  H: number,
) {
  const x = layer.x * W;
  const y = layer.y * H;
  const w = layer.w * W;
  const h = layer.h * H;
  const t = motionTransform(layer.motion, p, w, h);

  ctx.save();
  roundedRect(ctx, x, y, w, h, (layer.radius ?? 0) * Math.min(w, h));
  ctx.clip();

  // Inner frame: the image moves inside a fixed window, like a real cut.
  ctx.translate(x + w / 2 + t.dx, y + h / 2 + t.dy);
  if (layer.rotate) ctx.rotate((layer.rotate * Math.PI) / 180);
  if (t.rotate) ctx.rotate((t.rotate * Math.PI) / 180);
  if (t.clip < 1) {
    // Iris: clip to a growing circle inside the layer box.
    const radius = (Math.min(w, h) / 2) * t.clip;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.scale(t.scale * t.sx, t.scale);

  if (image) {
    drawCover(ctx, image as CanvasImageSource & { width: number; height: number }, -w / 2, -h / 2, w, h);
  } else {
    drawPlaceholder(ctx, -w / 2, -h / 2, w, h, layer.slot, spec.palette.accent);
  }
  ctx.restore();
}

export function renderPoster(canvas: HTMLCanvasElement, spec: TemplateSpec, images: FrameImage[] = []) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = Math.min(spec.width, 720);
  canvas.height = Math.round((canvas.width * spec.height) / spec.width);
  renderFrame({ ctx, spec, images, time: spec.duration * 0.22, poster: true });
}
