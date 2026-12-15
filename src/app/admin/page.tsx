import type { Metadata } from "next";
import { headers } from "next/headers";
import { env } from "@/lib/server/env";
import { healthReport } from "@/lib/server/health";
import { analyticsSnapshot } from "@/lib/server/analytics";
import { catalogCounts, listTemplates } from "@/lib/server/repo";
import { resolveQueueSnapshot } from "@/lib/server/resolver";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const headerStore = await headers();
  // The admin surface is read-only here: it reports state, it does not mutate the
  // catalog. Writes go through /api/admin/templates/:id with the same token.
  const authorized = token === env.ADMIN_TOKEN || headerStore.get("x-admin-token") === env.ADMIN_TOKEN;

  if (!authorized) {
    return (
      <div className="mx-auto max-w-md py-20">
        <h1 className="text-xl font-bold">Admin</h1>
        <p className="mt-2 text-sm text-chalk-dim">
          Append the admin token to this URL to see catalog and runtime state. The token is set with the ADMIN_TOKEN
          environment variable.
        </p>
        <form className="mt-4 flex gap-2">
          <input
            name="token"
            type="password"
            placeholder="Admin token"
            className="min-w-0 flex-1 rounded-lg border border-line bg-ink-700 px-3 py-2 text-sm"
          />
          <button type="submit" className="btn-primary">
            Open
          </button>
        </form>
      </div>
    );
  }

  const health = healthReport();
  const analytics = analyticsSnapshot();
  const queue = resolveQueueSnapshot();
  const page = listTemplates({ limit: 12, sort: "newest" });

  return (
    <div className="space-y-6 py-8">
      <header>
        <h1 className="text-xl font-bold">Admin</h1>
        <p className="mt-1 text-sm text-chalk-dim">
          Runtime state for this instance. Region {String(health.subsystems.runtime)}.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Health", value: health.status },
          { label: "Templates", value: String(catalogCounts.all) },
          { label: "Views", value: String(analytics.total) },
        ].map((item) => (
          <div key={item.label} className="panel p-3">
            <p className="label">{item.label}</p>
            <p className="mt-1 font-mono text-lg">{item.value}</p>
          </div>
        ))}
      </section>

      <section className="panel p-3">
        <h2 className="mb-2 text-sm font-semibold">Subsystems</h2>
        <pre className="overflow-x-auto rounded-lg bg-ink-800 p-3 font-mono text-[0.7rem] leading-relaxed text-chalk-dim">
          {JSON.stringify({ checks: health.checks, cache: health.subsystems.cache, queue, analytics }, null, 2)}
        </pre>
      </section>

      <section className="panel p-3">
        <h2 className="mb-2 text-sm font-semibold">Newest templates</h2>
        <ul className="divide-y divide-line text-[0.8rem]">
          {page.items.map((template) => (
            <li key={template.id} className="flex items-center justify-between py-1.5">
              <span className="truncate">{template.title}</span>
              <span className="ml-3 shrink-0 font-mono text-chalk-mute">
                #{template.id} · {template.ratio} · {template.slots}p
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
