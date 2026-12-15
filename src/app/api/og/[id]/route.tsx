import { ImageResponse } from "next/og";
import { getDetail } from "@/lib/server/catalog";
import { coverUrl } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Social card generated from the template itself, so it always matches the catalog. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const detail = await getDetail(id).catch(() => null);
  const title = detail?.title ?? "Template Viral";
  const accent = "#d7ff3a";
  const meta = detail
    ? `${detail.ratio} · ${detail.slots} photo slots · ${detail.duration_s.toFixed(1)}s · ${detail.app === "capcut" ? "CapCut" : "Alight Motion"}`
    : "CapCut and Alight Motion templates";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          justifyContent: "space-between",
          padding: "56px",
          background: "linear-gradient(135deg, #1b2130 0%, #09090a 70%)",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "640px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "24px" }}>
            <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: accent }} />
            Template Viral
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ fontSize: "60px", fontWeight: 700, lineHeight: 1.06, letterSpacing: "-0.03em" }}>{title}</div>
            <div style={{ fontSize: "26px", color: "#a9a9b1" }}>{meta}</div>
          </div>
          <div style={{ fontSize: "22px", color: "#787882" }}>
            Watch the preview, download the MP4, render your own photos
          </div>
        </div>
        {detail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl(detail.id, false)}
            alt=""
            width={380}
            height={518}
            style={{ borderRadius: "18px", objectFit: "cover" }}
          />
        ) : null}
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
