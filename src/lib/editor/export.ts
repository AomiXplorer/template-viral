/**
 * In-browser export. Frames are rendered by the same renderer the editor
 * previews, then encoded to H.264/MP4 with WebCodecs through mediabunny. When
 * the browser cannot encode H.264 the exporter falls back to MediaRecorder so the
 * user still gets a file, and says which container it produced.
 */
import type { TemplateSpec } from "../types";
import { renderFrame, type FrameImage } from "./render";

export type ExportProgress = {
  phase: "preparing" | "rendering" | "encoding" | "finalizing" | "done";
  progress: number;
  fps: number;
};

export interface ExportResult {
  blob: Blob;
  extension: "mp4" | "webm";
  mimeType: string;
  durationSeconds: number;
  frames: number;
}

export interface ExportOptions {
  spec: TemplateSpec;
  images: FrameImage[];
  fps?: number;
  onProgress?: (state: ExportProgress) => void;
  signal?: AbortSignal;
}

const MAX_EDGE = 1080;

function scaledSize(spec: TemplateSpec) {
  const scale = Math.min(1, MAX_EDGE / Math.max(spec.width, spec.height));
  return {
    width: Math.round((spec.width * scale) / 2) * 2,
    height: Math.round((spec.height * scale) / 2) * 2,
  };
}

export async function exportVideo(options: ExportOptions): Promise<ExportResult> {
  const { spec, images, fps = 30, onProgress, signal } = options;
  const { width, height } = scaledSize(spec);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas 2D is not available in this browser.");

  const totalFrames = Math.max(1, Math.round(spec.duration * fps));
  onProgress?.({ phase: "preparing", progress: 0, fps });

  const supportsWebCodecs = typeof window !== "undefined" && "VideoEncoder" in window;

  if (supportsWebCodecs) {
    try {
      const mediabunny = await import("mediabunny");
      const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_HIGH } = mediabunny as unknown as {
        Output: new (options: { format: unknown; target: unknown }) => {
          addVideoTrack: (source: unknown) => void;
          start: () => Promise<void>;
          finalize: () => Promise<void>;
          target: { buffer: ArrayBuffer | null };
        };
        Mp4OutputFormat: new (options?: { fastStart?: "in-memory" }) => unknown;
        BufferTarget: new () => { buffer: ArrayBuffer | null };
        CanvasSource: new (canvas: HTMLCanvasElement, options: { codec: string; bitrate: number }) => {
          add: (timestamp: number, duration: number) => Promise<void>;
          close: () => void;
        };
        QUALITY_HIGH: number;
      };

      const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
      const source = new CanvasSource(canvas, { codec: "avc", bitrate: QUALITY_HIGH });
      output.addVideoTrack(source);
      await output.start();

      for (let frame = 0; frame < totalFrames; frame += 1) {
        if (signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
        const time = frame / fps;
        renderFrame({ ctx, spec, images, time });
        await source.add(time, 1 / fps);
        if (frame % 6 === 0) {
          onProgress?.({ phase: "rendering", progress: (frame + 1) / totalFrames, fps });
          // Yield so the tab stays responsive and progress can paint.
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      onProgress?.({ phase: "finalizing", progress: 0.98, fps });
      source.close();
      await output.finalize();
      const buffer = output.target.buffer;
      if (!buffer) throw new Error("Encoder returned no data.");
      onProgress?.({ phase: "done", progress: 1, fps });
      return {
        blob: new Blob([buffer], { type: "video/mp4" }),
        extension: "mp4",
        mimeType: "video/mp4",
        durationSeconds: spec.duration,
        frames: totalFrames,
      };
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
      // Fall through to MediaRecorder rather than failing the export outright.
      console.warn("MP4 export unavailable, falling back to MediaRecorder:", error);
    }
  }

  return recordWithMediaRecorder({ ctx, spec, images, fps, totalFrames, onProgress, signal });
}

async function recordWithMediaRecorder(args: {
  ctx: CanvasRenderingContext2D;
  spec: TemplateSpec;
  images: FrameImage[];
  fps: number;
  totalFrames: number;
  onProgress?: (state: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const { ctx, spec, images, fps, totalFrames, onProgress, signal } = args;
  const canvas = ctx.canvas;
  const stream = canvas.captureStream(fps);
  const mimeCandidates = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const mimeType = mimeCandidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const finished = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  const frameInterval = 1000 / fps;
  const startedAt = performance.now();
  for (let frame = 0; frame < totalFrames; frame += 1) {
    if (signal?.aborted) {
      recorder.stop();
      throw new DOMException("Export cancelled", "AbortError");
    }
    renderFrame({ ctx, spec, images, time: frame / fps });
    const target = startedAt + (frame + 1) * frameInterval;
    const wait = target - performance.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    if (frame % 6 === 0) onProgress?.({ phase: "encoding", progress: (frame + 1) / totalFrames, fps });
  }
  recorder.stop();
  await finished;
  stream.getTracks().forEach((track) => track.stop());

  const extension = mimeType.startsWith("video/mp4") ? "mp4" : "webm";
  onProgress?.({ phase: "done", progress: 1, fps });
  return {
    blob: new Blob(chunks, { type: mimeType }),
    extension,
    mimeType,
    durationSeconds: spec.duration,
    frames: totalFrames,
  };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke on the next tick so Safari has finished starting the download.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60) || "template";
}
