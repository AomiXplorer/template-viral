import { headers } from "next/headers";
import type { Locale } from "./types";

/** Middleware rewrites /id/* to /* and tags the request, so every page knows its locale. */
export async function getLocale(): Promise<Locale> {
  const store = await headers();
  return store.get("x-locale") === "id" ? "id" : "en";
}
