import { NextResponse, type NextRequest } from "next/server";

/**
 * Locale routing. Indonesian lives under /id with real, indexable URLs, but the
 * page tree is written once: the middleware rewrites /id/t/12 to /t/12 and tags
 * the request, so server components render the same tree in another language.
 * It also keeps the two language versions out of each other's canonical space.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/id") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    const headers = new Headers(request.headers);
    headers.set("x-locale", "id");
    return NextResponse.rewrite(url, { request: { headers } });
  }

  if (pathname.startsWith("/id/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    url.search = search;
    const headers = new Headers(request.headers);
    headers.set("x-locale", "id");
    return NextResponse.rewrite(url, { request: { headers } });
  }

  const headers = new Headers(request.headers);
  headers.set("x-locale", "en");
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|robots.txt|sitemap.xml).*)"],
};
