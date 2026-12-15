import { createHash } from "node:crypto";

export const runtime = "nodejs";

/** Deterministic identicon, generated rather than stored, so it can never 404. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const digest = createHash("sha256").update(id).digest();
  const hue = (digest[0]! * 360) / 255;
  const accent = `hsl(${Math.round(hue)} 85% 62%)`;
  const cells: string[] = [];
  for (let y = 0; y < 5; y += 1) {
    for (let x = 0; x < 3; x += 1) {
      if (digest[1 + y * 3 + x]! % 2 === 0) continue;
      cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
      cells.push(`<rect x="${4 - x}" y="${y}" width="1" height="1"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5 5" width="160" height="160" shape-rendering="crispEdges"><rect width="5" height="5" fill="#111113"/><g fill="${accent}">${cells.join("")}</g></svg>`;
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=31536000, immutable" },
  });
}
