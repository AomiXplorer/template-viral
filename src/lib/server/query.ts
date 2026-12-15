/**
 * A typed query builder for the catalog: filter, sort and cursor pagination in
 * one place, so no endpoint hand-rolls its own (and no filter can be injected
 * into a data access path). Values are always passed as data, never concatenated
 * into a query string, which is the JSON-store equivalent of a bound parameter.
 */
export type SortKey = "newest" | "oldest" | "views" | "duration" | "slots" | "title";

export interface CatalogQuery {
  app?: string;
  ratio?: string;
  slots?: number;
  tier?: string;
  ai?: boolean;
  q?: string;
  sort?: SortKey;
  limit: number;
  cursor?: string;
}

export interface Paged<T> {
  items: T[];
  next: string | null;
}

/** Opaque cursor: the sort key of the last item plus its id as a tiebreaker. */
export function encodeCursor(sortValue: string | number, id: string): string {
  return Buffer.from(`${sortValue}|${id}`, "utf8").toString("base64url");
}

export function decodeCursor(cursor: string): { sortValue: string; id: string } | null {
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const index = raw.lastIndexOf("|");
    if (index <= 0) return null;
    return { sortValue: raw.slice(0, index), id: raw.slice(index + 1) };
  } catch {
    return null;
  }
}

export function compareSort(sort: SortKey, a: Record<string, unknown>, b: Record<string, unknown>): number {
  switch (sort) {
    case "oldest":
      return String(a.createdAt).localeCompare(String(b.createdAt));
    case "views":
      return Number(b.views) - Number(a.views);
    case "duration":
      return Number(b.duration) - Number(a.duration);
    case "slots":
      return Number(b.slots) - Number(a.slots);
    case "title":
      return String(a.title).localeCompare(String(b.title), "id");
    case "newest":
    default:
      return String(b.createdAt).localeCompare(String(a.createdAt));
  }
}

export function sortValue(sort: SortKey, item: Record<string, unknown>): string | number {
  switch (sort) {
    case "oldest":
    case "newest":
      return String(item.createdAt);
    case "views":
      return Number(item.views);
    case "duration":
      return Number(item.duration);
    case "slots":
      return Number(item.slots);
    case "title":
      return String(item.title);
    default:
      return String(item.createdAt);
  }
}

/** Cursor comparison in sort order; true when `item` sorts strictly after the cursor. */
export function isAfterCursor(
  sort: SortKey,
  item: Record<string, unknown>,
  cursor: { sortValue: string; id: string },
): boolean {
  const descending = sort === "newest" || sort === "views" || sort === "duration" || sort === "slots";
  const value = sortValue(sort, item);
  if (typeof value === "number") {
    const cursorNumber = Number(cursor.sortValue);
    if (Number.isFinite(cursorNumber) && value !== cursorNumber) {
      return descending ? value < cursorNumber : value > cursorNumber;
    }
    return String(item.id) > cursor.id;
  }
  const cmp = String(value).localeCompare(cursor.sortValue, "id");
  if (cmp !== 0) return descending ? cmp < 0 : cmp > 0;
  // Same sort value: the id is the tiebreaker, so no row can be skipped or repeated.
  return String(item.id) > cursor.id;
}
