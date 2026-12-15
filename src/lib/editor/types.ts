/** Layer model for the local photo renderer (independent of the upstream API). */
export type MotionKind =
  | "none"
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

export interface BaseLayer {
  from: number;
  to: number;
  fade?: number;
}

export interface SlotLayer extends BaseLayer {
  kind: "slot";
  slot: number;
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  rotate?: number;
  motion: MotionKind;
}

export interface TextLayer extends BaseLayer {
  kind: "text";
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  weight?: number;
  align?: CanvasTextAlign;
  tracking?: number;
}

export interface BarLayer extends BaseLayer {
  kind: "bar";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rotate?: number;
}

export type TemplateLayer = SlotLayer | TextLayer | BarLayer;

export interface TemplateSpec {
  id: string;
  title: string;
  ratio: string;
  width: number;
  height: number;
  duration: number;
  slots: number;
  palette: { bg: string; tint: string; accent: string; ink: string };
  layers: TemplateLayer[];
  fx: { vignette: boolean; grain: boolean; scanlines: boolean; letterbox: boolean };
}
