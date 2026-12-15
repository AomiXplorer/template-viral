export type TemplateApp = "alight-motion" | "capcut";

export type TemplateRatio = "9:16" | "1:1" | "4:5" | "16:9";

export type TemplateTier = "free" | "pro";

export type MotionKind =
  | "kenburns"
  | "push-in"
  | "zoom-out"
  | "slide-left"
  | "slide-up"
  | "flip"
  | "rotate"
  | "iris"
  | "sway"
  | "strobe"
  | "pan-right";

export interface SlotLayer {
  kind: "slot";
  slot: number;
  /** Normalised geometry, 0..1 of the canvas. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Degrees. */
  rotate?: number;
  /** Fraction of the layer's shortest side. */
  radius?: number;
  motion: MotionKind;
  from: number;
  to: number;
  fade?: number;
}

export interface TextLayer {
  kind: "text";
  text: string;
  x: number;
  y: number;
  /** Font size as a fraction of canvas width. */
  size: number;
  weight?: number;
  color: string;
  align?: "left" | "center" | "right";
  from: number;
  to: number;
  fade?: number;
  tracking?: number;
}

export interface BarLayer {
  kind: "bar";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rotate?: number;
  from: number;
  to: number;
  fade?: number;
}

export type TemplateLayer = SlotLayer | TextLayer | BarLayer;

export interface TemplateSpec {
  id: string;
  title: string;
  app: TemplateApp;
  ratio: TemplateRatio;
  width: number;
  height: number;
  /** Seconds. */
  duration: number;
  slots: number;
  tier: TemplateTier;
  ai: boolean;
  recipe: string;
  palette: { bg: string; accent: string; ink: string; tint: string };
  fx: { vignette: boolean; grain: boolean; scanlines: boolean; letterbox: boolean };
  layers: TemplateLayer[];
  packageId?: string;
  createdAt: string;
  views: number;
}

export interface TemplateSummary {
  id: string;
  title: string;
  app: TemplateApp;
  ratio: TemplateRatio;
  width: number;
  height: number;
  duration: number;
  slots: number;
  tier: TemplateTier;
  ai: boolean;
  palette: TemplateSpec["palette"];
  recipe: string;
  packageId?: string;
  /** The renderable spec, so a card can draw the real layout instead of a stock image. */
  spec: TemplateSpec;
}

export interface TemplateDetail extends TemplateSummary {
  related: TemplateSummary[];
  package?: { id: string; title: string; projects: Array<{ id: string; title: string; ratio: TemplateRatio }> };
}

export interface PackageSummary {
  id: string;
  title: string;
  projects: Array<{ id: string; title: string; ratio: TemplateRatio }>;
  cover: TemplateSummary;
}

export interface CatalogPage {
  items: TemplateSummary[];
  next: string | null;
  counts: { all: number; ai: number; mine: number };
}

export interface FacetSummary {
  ratio: TemplateRatio;
  count: number;
}

export interface ImportJob {
  id: string;
  source: "tiktok" | "youtube" | "capcut" | "alight-motion" | "unknown";
  url: string;
  status: "queued" | "resolving" | "ready" | "failed";
  progress: number;
  templateId: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export type Locale = "en" | "id";
