import { ImageResponse } from "next/og";
import { getTemplate } from "@/lib/server/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Social card generated from the template itself, so it always matches the catalog. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const template = getTemplate(id);
  const title = template?.title ?? "Template Viral";
  const accent = template?.palette.accent ?? "#d7ff3a";
  const bg = template?.palette.bg ?? "#09090a";
  const tint = template?.palette.tint ?? "#1b2130";
  const meta = template
    ? `${template.ratio} · ${template.slots} photo slots · ${template.duration.toFixed(1)}s`
    : "CapCut and Alight Motion templates";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: `linear-gradient(135deg, ${tint} 0%, ${bg} 70%)`,
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "26px", letterSpacing: "-0.01em" }}>
          <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: accent }} />
          Template Viral
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "68px", fontWeight: 700, lineHeight: 1.06, letterSpacing: "-0.03em", maxWidth: "980px" }}>
            {title}
          </div>
          <div style={{ fontSize: "28px", color: "#a9a9b1" }}>{meta}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "24px", color: "#787882" }}>
          <span>Fill the slots, export the MP4, in the browser</span>
          <span style={{ color: accent }}>templateviral.web.id</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
