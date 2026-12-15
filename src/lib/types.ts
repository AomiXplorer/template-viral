/**
 * The upstream data contract, mirrored exactly. These are the shapes
 * templateviral.web.id returns from /api/templates and /api/t/:id, so the app
 * never invents fields the source does not have.
 */
export type Locale = "en" | "id";

export type TemplateApp = "alight-motion" | "capcut";
export type TemplateRatio = "9:16" | "1:1" | "4:5" | "16:9";
export type TemplateTier = "free" | "pro";

export interface TemplateSummary {
  id: string;
  title: string;
  ai: boolean;
  tier: TemplateTier;
  app: TemplateApp;
  ratio: TemplateRatio;
  width: number;
  height: number;
  duration_s: number;
  slots: number;
  preview: boolean;
  preview_av1: boolean;
  preview_v: string;
}

export interface Song {
  title?: string | null;
  artist?: string | null;
  url?: string | null;
  [key: string]: unknown;
}

export interface TemplateDetail extends TemplateSummary {
  custom_cover: boolean;
  author: string | null;
  songs: Song[];
  related: TemplateSummary[];
  group_id?: string | null;
}

export interface CatalogCounts {
  all: number;
  ai: number;
  mine: number;
}

export interface CatalogPage {
  items: TemplateSummary[];
  next: string | null;
  counts: CatalogCounts;
}

export interface PackageSummary {
  id: string;
  title?: string;
  projects?: Array<{ id: string; title: string; ratio?: string }>;
  [key: string]: unknown;
}

/** A social post resolved from a pasted link. */
export interface ResolvedPost {
  platform: string;
  id: string;
  url: string;
  author?: string | null;
  title?: string | null;
  cover?: string | null;
}

/** A template the resolver found in that post (comments, bio, description). */
export interface ResolvedPreset {
  id?: string | null;
  title?: string | null;
  app?: TemplateApp | string | null;
  ratio?: string | null;
  slots?: number | null;
  url?: string | null;
  template?: string | null;
  [key: string]: unknown;
}

export interface ResolveResult {
  post: ResolvedPost | null;
  presets: ResolvedPreset[];
  external_links: string[];
  scanned?: Record<string, unknown>;
  error?: string;
}

export interface ImportJob {
  id: string;
  status: "queued" | "resolving" | "ready" | "failed" | string;
  progress?: number;
  template?: string | null;
  template_id?: string | null;
  error?: string | null;
  url?: string | null;
  [key: string]: unknown;
}

export interface FacetEntry {
  value: string;
  count: number;
}
