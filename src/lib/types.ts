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

/**
 * A template the resolver found in that post (bio, caption, comments).
 *
 * Note the two ids: `id` is the Alight Motion / CapCut project id, which is NOT a
 * catalog id. The catalog id, when the preset has already been published, is
 * `existing_template.id` — and a `pending` existing_template still 404s upstream,
 * so it must not be linked internally.
 */
export interface ResolvedPreset {
  id?: string | null;
  title?: string | null;
  app?: TemplateApp | string | null;
  ratio?: string | null;
  slots?: number | null;
  link?: string | null;
  raw_url?: string | null;
  url?: string | null;
  template?: string | null;
  found_in?: string | null;
  label?: string | null;
  snippet?: string | null;
  obfuscated?: boolean | null;
  community_source?: boolean | null;
  awaiting_review?: boolean | null;
  existing_template?: {
    id: string;
    title?: string | null;
    ratio?: string | null;
    status?: string | null;
  } | null;
  [key: string]: unknown;
}

export interface ExternalLink {
  url: string;
  host_label?: string | null;
  label?: string | null;
  snippet?: string | null;
}

export interface ResolveResult {
  post: ResolvedPost | null;
  presets: ResolvedPreset[];
  external_links: ExternalLink[];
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
