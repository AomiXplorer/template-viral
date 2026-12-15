import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getLocale } from "@/lib/locale";
import { env } from "@/lib/server/env";

const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
  weight: ["400", "500"],
});

const siteUrl = env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Template Viral — CapCut & Alight Motion video templates",
    template: "%s — Template Viral",
  },
  description:
    "Browse CapCut and Alight Motion templates with real previews. Watch a template, download its MP4, or render your own photos into the same ratio, length and slot count, in the browser.",
  applicationName: "Template Viral",
  alternates: {
    canonical: "/",
    languages: { en: "/", id: "/id", "x-default": "/" },
  },
  openGraph: {
    type: "website",
    siteName: "Template Viral",
    locale: "en_US",
    alternateLocale: ["id_ID"],
    title: "Template Viral — CapCut & Alight Motion video templates",
    description:
      "CapCut and Alight Motion templates with real previews, MP4 download and a local photo render.",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg" }],
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#09090a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#org`,
        name: "Template Viral",
        url: `${siteUrl}/`,
        logo: { "@type": "ImageObject", url: `${siteUrl}/icon.svg` },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#site`,
        name: "Template Viral",
        url: `${siteUrl}/`,
        inLanguage: ["en", "id"],
        publisher: { "@id": `${siteUrl}/#org` },
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#app`,
        name: "Template Viral",
        url: `${siteUrl}/`,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
    ],
  };

  return (
    <html lang={locale} className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-acid focus:px-4 focus:py-2 focus:text-ink-900"
        >
          Skip to content
        </a>
        <SiteHeader locale={locale} />
        <main id="main" className="shell pb-24">
          {children}
        </main>
        <SiteFooter locale={locale} />
        <script
          type="application/ld+json"
          // Static, server-built JSON-LD. No user input reaches this string.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
