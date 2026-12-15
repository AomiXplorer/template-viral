#!/usr/bin/env node
/**
 * Builds data/templates.json: a deterministic, procedurally generated template catalog.
 * Every geometry and animation here is original to this project.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "../data/templates.json");

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261216);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (a, b, step = 0.05) => Math.round((a + rnd() * (b - a)) / step) * step;
const round = (n, p = 4) => Number(n.toFixed(p));

const RATIOS = {
  "9:16": [1080, 1920],
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "16:9": [1920, 1080],
};

const PALETTES = [
  { bg: "#0d0f14", accent: "#d7ff3a", ink: "#f4f4f5", tint: "#1b2130" },
  { bg: "#12080c", accent: "#ff6b5e", ink: "#fff3ee", tint: "#2a1218" },
  { bg: "#08110f", accent: "#5ef2c0", ink: "#eafaf4", tint: "#0f2a24" },
  { bg: "#0f0a14", accent: "#c9a0ff", ink: "#f6efff", tint: "#211636" },
  { bg: "#100f08", accent: "#f5c451", ink: "#fdf6e3", tint: "#2b2410" },
  { bg: "#0a0d13", accent: "#7cc4ff", ink: "#eef6ff", tint: "#122036" },
  { bg: "#140a0a", accent: "#ff9f45", ink: "#fff4e8", tint: "#301a12" },
  { bg: "#0b0b0b", accent: "#f4f4f5", ink: "#f4f4f5", tint: "#1d1d20" },
  { bg: "#0a1118", accent: "#6ef0ff", ink: "#e9fdff", tint: "#0f2733" },
  { bg: "#120d10", accent: "#ff7ab8", ink: "#ffeef7", tint: "#2a1420" },
];

const NOUNS = ["Senja", "Gelombang", "Hujan", "Kota", "Pantai", "Cermin", "Nadi", "Kabut", "Lampu", "Jejak", "Bulan", "Suara", "Warna", "Pulang", "Cerita", "Angin", "Tepi", "Nada"];
const MODS = ["Terakhir", "Pertama", "Tanpa Nama", "Kecil", "Panjang", "Sunyi", "Pagi", "Malam", "Kedua", "di Bandung", "di Jakarta", "Sendiri"];
const ENGLISH = ["Slow Burn", "Neon Split", "Paper Cuts", "Night Drive", "Soft Static", "Cold Open", "Gold Hour", "Deep Cut", "Film Grain", "Blue Hour", "Hard Light", "Quiet Frames"];
const SERIES = ["Seri", "Rangkaian", "Rilisan", "Kumpulan"];

const used = new Set();
function makeTitle(i) {
  for (let tries = 0; tries < 40; tries += 1) {
    const roll = rnd();
    let t;
    if (roll < 0.42) t = `${pick(NOUNS)} ${pick(MODS)}`;
    else if (roll < 0.62) t = `${pick(ENGLISH)} ${String(1 + Math.floor(rnd() * 9)).padStart(2, "0")}`;
    else if (roll < 0.8) t = `${pick(SERIES)} ${String(10 + i).padStart(2, "0")} — ${pick(NOUNS)}`;
    else t = `${pick(NOUNS)} ${pick(NOUNS)} ${String(Math.floor(rnd() * 40) + 1).padStart(2, "0")}`;
    if (!used.has(t.toLowerCase())) {
      used.add(t.toLowerCase());
      return t;
    }
  }
  return `Untitled ${i}`;
}

/** Sequential time windows that tile the duration with an overlap. */
function windows(n, duration, overlap = 0.45) {
  const hold = duration / n;
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const from = i * hold;
    const to = Math.min(duration, from + hold + overlap);
    out.push({ from: round(from, 3), to: round(to, 3) });
  }
  return out;
}

function grid(n, { margin = 0.07, gap = 0.028, cols } = {}) {
  const c = cols || Math.ceil(Math.sqrt(n));
  const r = Math.ceil(n / c);
  const w = (1 - margin * 2 - gap * (c - 1)) / c;
  const h = (1 - margin * 2 - gap * (r - 1)) / r;
  const cells = [];
  for (let i = 0; i < n; i += 1) {
    const cx = i % c;
    const cy = Math.floor(i / c);
    cells.push({ x: round(margin + cx * (w + gap)), y: round(margin + cy * (h + gap)), w: round(w), h: round(h) });
  }
  return cells;
}

const RECIPES = {
  "kenburns-collage": (c) => {
    const cells = grid(c.slots, { cols: c.slots > 5 ? 3 : 2 });
    const w = windows(c.slots, c.duration, 0.8);
    return {
      fx: { vignette: true, grain: true, scanlines: false, letterbox: false },
      layers: cells.map((cell, i) => ({
        kind: "slot", slot: i, ...cell, radius: 0.03, motion: "kenburns", ...w[i], fade: 0.35,
      })),
    };
  },
  "stack-flip": (c) => {
    const w = windows(c.slots, c.duration, 0.55);
    return {
      fx: { vignette: true, grain: false, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => ({
        kind: "slot", slot: i, x: 0.08 + i * 0.006, y: 0.14 + i * 0.004, w: 0.84, h: 0.66,
        rotate: i % 2 === 0 ? -2.2 : 2.2, radius: 0.025, motion: "flip", ...w[i], fade: 0.3,
      })),
    };
  },
  "grid-reveal": (c) => {
    const cells = grid(c.slots, { cols: c.slots > 6 ? 3 : 2, gap: 0.02, margin: 0.06 });
    const step = (c.duration * 0.62) / Math.max(1, c.slots);
    return {
      fx: { vignette: false, grain: true, scanlines: false, letterbox: false },
      layers: cells.map((cell, i) => ({
        kind: "slot", slot: i, ...cell, radius: 0.02, motion: "push-in",
        from: round(i * step, 3), to: round(c.duration, 3), fade: 0.25,
      })),
    };
  },
  "slide-panels": (c) => {
    const w = 1 / c.slots;
    const win = windows(c.slots, c.duration, 0.3);
    return {
      fx: { vignette: false, grain: false, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => ({
        kind: "slot", slot: i, x: round(i * w), y: 0, w: round(w), h: 1, radius: 0, motion: "slide-up", ...win[i], fade: 0.2,
      })),
    };
  },
  polaroid: (c) => {
    const win = windows(c.slots, c.duration, 0.5);
    const spots = [
      [0.06, 0.1], [0.5, 0.06], [0.14, 0.52], [0.54, 0.48], [0.3, 0.3], [0.08, 0.68], [0.56, 0.7], [0.32, 0.08],
    ];
    return {
      fx: { vignette: true, grain: true, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => {
        const [x, y] = spots[i % spots.length];
        return {
          kind: "slot", slot: i, x, y, w: 0.4, h: 0.34, rotate: i % 2 === 0 ? -5.5 : 4.5,
          radius: 0.012, motion: "rotate", ...win[i], fade: 0.3,
        };
      }),
    };
  },
  orbit: (c) => {
    const win = windows(c.slots, c.duration, 0.6);
    const size = c.slots <= 3 ? 0.52 : c.slots <= 5 ? 0.4 : 0.32;
    return {
      fx: { vignette: true, grain: false, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => {
        const a = (i / c.slots) * Math.PI * 2 - Math.PI / 2;
        const rad = c.slots <= 3 ? 0.06 : 0.2;
        return {
          kind: "slot", slot: i,
          x: round(0.5 - size / 2 + Math.cos(a) * rad), y: round(0.5 - size / 2 + Math.sin(a) * rad * 0.8),
          w: size, h: size, radius: 0.5, motion: "iris", ...win[i], fade: 0.4,
        };
      }),
    };
  },
  "strobe-cut": (c) => {
    const win = windows(c.slots, c.duration, 0.02);
    return {
      fx: { vignette: true, grain: true, scanlines: true, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => ({
        kind: "slot", slot: i, x: 0, y: 0, w: 1, h: 1, radius: 0, motion: "zoom-out", ...win[i], fade: 0.08,
      })),
    };
  },
  "duotone-bands": (c) => {
    const bandH = 1 / c.slots;
    const win = windows(c.slots, c.duration, 0.7);
    const layers = [];
    for (let i = 0; i < c.slots; i += 1) {
      layers.push({
        kind: "slot", slot: i, x: 0, y: round(i * bandH), w: 1, h: round(bandH + 0.004),
        radius: 0, motion: "pan-right", ...win[i], fade: 0.25,
      });
      layers.push({ kind: "bar", x: 0.06, y: round(i * bandH + bandH * 0.42), w: 0.16, h: 0.008, color: c.palette.accent, from: win[i].from, to: win[i].to, fade: 0.4 });
    }
    return { fx: { vignette: false, grain: true, scanlines: false, letterbox: false }, layers };
  },
  letterbox: (c) => {
    const win = windows(c.slots, c.duration, 0.9);
    return {
      fx: { vignette: true, grain: true, scanlines: false, letterbox: true },
      layers: Array.from({ length: c.slots }, (_, i) => ({
        kind: "slot", slot: i, x: 0, y: 0.12, w: 1, h: 0.76, radius: 0, motion: i % 2 === 0 ? "pan-right" : "push-in", ...win[i], fade: 0.5,
      })),
    };
  },
  "split-diagonal": (c) => {
    const win = windows(c.slots, c.duration, 0.4);
    return {
      fx: { vignette: true, grain: false, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => ({
        kind: "slot", slot: i, x: i % 2 === 0 ? -0.04 : 0.36, y: i % 2 === 0 ? 0.06 : 0.44,
        w: 0.66, h: 0.5, rotate: i % 2 === 0 ? -7 : 7, radius: 0.02,
        motion: i % 2 === 0 ? "slide-left" : "slide-up", ...win[i], fade: 0.3,
      })),
    };
  },
  "zoom-stack": (c) => {
    const win = windows(c.slots, c.duration, 0.6);
    return {
      fx: { vignette: true, grain: true, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => {
        const inset = 0.06 + i * (0.34 / Math.max(1, c.slots));
        return {
          kind: "slot", slot: i, x: round(inset), y: round(inset * 1.4), w: round(1 - inset * 2), h: round(1 - inset * 2.8),
          radius: 0.03, motion: "push-in", ...win[i], fade: 0.35,
        };
      }),
    };
  },
  "wave-strip": (c) => {
    const win = windows(c.slots, c.duration, 0.6);
    const tileW = 0.56;
    return {
      fx: { vignette: false, grain: true, scanlines: false, letterbox: false },
      layers: Array.from({ length: c.slots }, (_, i) => ({
        kind: "slot", slot: i, x: round(-0.12 + i * (tileW * 0.62)), y: 0.24,
        w: tileW, h: 0.52, radius: 0.03, motion: "sway", ...win[i], fade: 0.4,
      })),
    };
  },
};

const RECIPE_KEYS = Object.keys(RECIPES);

const APPS = ["alight-motion", "capcut"];
const RATIO_KEYS = Object.keys(RATIOS);

const templates = [];
const TOTAL = 72;
for (let i = 0; i < TOTAL; i += 1) {
  const app = i % 3 === 0 ? "capcut" : "alight-motion";
  const ratio = RATIO_KEYS[i % RATIO_KEYS.length];
  const slots = [2, 3, 4, 5, 6, 7, 8][i % 7];
  const recipe = RECIPE_KEYS[i % RECIPE_KEYS.length];
  const palette = PALETTES[i % PALETTES.length];
  const [width, height] = RATIOS[ratio];
  const duration = round(between(8, 30, 0.1), 2);
  const title = makeTitle(i);
  const ctx = { slots, duration, palette, ratio, title };
  const built = RECIPES[recipe](ctx);
  const layers = [...built.layers];
  // Intro title card + accent rule, present on every template.
  layers.push({
    kind: "text", text: title.toUpperCase(), x: 0.07, y: 0.86, size: 0.052,
    weight: 700, color: palette.ink, align: "left", tracking: 0.02,
    from: 0, to: Math.min(2.4, duration), fade: 0.5,
  });
  layers.push({
    kind: "bar", x: 0.07, y: 0.9, w: 0.14, h: 0.006, color: palette.accent,
    from: 0, to: Math.min(2.4, duration), fade: 0.5,
  });
  const id = String(i + 1);
  templates.push({
    id,
    title,
    app,
    ratio,
    width,
    height,
    duration,
    slots,
    tier: i % 11 === 0 ? "pro" : "free",
    ai: false,
    recipe,
    palette,
    fx: built.fx,
    layers,
    createdAt: new Date(Date.UTC(2026, 0, 1) + i * 36e5 * 26).toISOString(),
    views: 120 + Math.floor(rnd() * 18400),
  });
}

// A handful of multi-project packages: the same idea exported at several ratios.
const packages = [];
const packageSeeds = [0, 7, 19, 31, 44];
packageSeeds.forEach((seedIndex, p) => {
  const base = templates[seedIndex];
  const members = templates.filter((t) => t.title.split(" ")[0] === base.title.split(" ")[0]).slice(0, 3);
  const group = members.length > 1 ? members : [base, templates[(seedIndex + 5) % templates.length]];
  const packageId = String(p + 1);
  group.forEach((t) => {
    t.packageId = packageId;
  });
  packages.push({
    id: packageId,
    title: `${base.title.split(" ").slice(0, 2).join(" ")} — set ${String(p + 1).padStart(2, "0")}`,
    projectIds: group.map((t) => t.id),
  });
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), templates, packages }, null, 0));
console.log(`wrote ${templates.length} templates, ${packages.length} packages -> ${out}`);
