"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Report to the same structured log stream as the API, with the digest that
    // ties this render to the server log line.
    console.error(JSON.stringify({ level: "error", msg: "render_error", digest: error.digest ?? null }));
  }, [error]);

  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="text-2xl font-bold">Something broke on this page</h1>
      <p className="mt-2 text-sm text-chalk-dim">
        It has been logged with an id{error.digest ? ` (${error.digest})` : ""}. Retrying usually works.
      </p>
      <button type="button" onClick={reset} className="btn-primary mt-6">
        Try again
      </button>
    </div>
  );
}
