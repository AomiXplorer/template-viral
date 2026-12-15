import { logger } from "@/lib/server/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Server-sent events. Chosen over a WebSocket on purpose: a serverless function
 * cannot hold a duplex socket, but it can stream a response, and the client only
 * ever needs one direction. The stream closes itself before the platform timeout
 * and sends a heartbeat so a dead connection is noticed quickly.
 */
export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let closed = false;
  const startedAt = Date.now();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      send("hello", { at: new Date().toISOString(), build: process.env.VERCEL_GIT_COMMIT_SHA ?? "dev" });
      const heartbeat = setInterval(() => {
        if (Date.now() - startedAt > 45_000) {
          clearInterval(heartbeat);
          closed = true;
          controller.close();
          return;
        }
        send("ping", { at: Date.now() });
      }, 15_000);
      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
        logger.debug("sse.client_disconnected", { ms: Date.now() - startedAt });
      });
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
