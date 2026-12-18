import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { PostHogProvider } from "@/components/posthog-provider";
import { CrispChat } from "@/components/crisp-chat";
import { CalDemoProvider } from "@/components/marketing/cal-demo-modal";
import { GoogleTags, GoogleTagManagerNoScript } from "@/components/analytics/google-tags";
import { PlatformOnly } from "@/components/analytics/platform-only";
import { Toaster } from "@/components/ui/sonner";
import { preload } from "react-dom";
import "./fonts.generated.css";
import { FONT_PRELOADS } from "./fonts.generated";
import "./globals.css";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { portalConfig } from "@/lib/portal-config";
import { BRAND_NAME } from "@/lib/brand";
import { serializeJsonLd } from "@/lib/seo/serialize-json-ld";

// Inter covers UI + body + headings (single geometric sans, per design system).
// JetBrains Mono handles code, small labels, and tabular data figures.
// Self-hosted subsets from scripts/fonts/subset-fonts.py (see scripts/fonts/README.md):
// the core files are preloaded; extended files load via unicode-range only
// when a page uses one of their characters.

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F5F5",
};

export const metadata: Metadata = {
  title: `${BRAND_NAME}: Leasing intelligence for real estate operators`,
  description:
    "LeaseStack tells real estate operators exactly what their digital marketing is doing, and exactly what to do about it. One platform, every signal, on your domain.",
  metadataBase: new URL(portalConfig.appUrl),
  icons: {
    // 2026-05-30 (Adam bug): cache-bust query string. Adam reported
    // the favicon still showed Wholesail's sailboat even though the
    // committed PNGs were already the LeaseStack stacked-floors mark.
    // Browsers cache favicons aggressively (often beyond Ctrl+F5),
    // keyed on the URL. Bumping the ?v= forces a fresh fetch on the
    // next page load without requiring users to clear their cache.
    // Increment ?v= any time the icon files change.
    icon: [
      { url: "/favicon.svg?v=4", type: "image/svg+xml" },
      { url: "/icon-32x32.png?v=4", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png?v=4", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=4", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png?v=4", sizes: "180x180" }],
    shortcut: "/favicon.svg?v=4",
    other: [{ rel: "mask-icon", url: "/favicon.svg?v=4", color: "#0f62fe" }],
  },
  openGraph: {
    title: `${BRAND_NAME}: See which marketing produces signed leases`,
    description:
      "LeaseStack connects your PMS, website, and ad accounts, then shows which leads became signed leases and where they came from.",
    type: "website",
    siteName: BRAND_NAME,
    images: [
      {
        url: "/logos/og-share-2026-12.png",
        width: 1200,
        height: 630,
        alt: `${BRAND_NAME}: See which marketing produces signed leases`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_NAME}: See which marketing produces signed leases`,
    description:
      "LeaseStack connects your PMS, website, and ad accounts, then shows which leads became signed leases and where they came from.",
    images: [
      {
        url: "/logos/og-share-2026-12.png",
        width: 1200,
        height: 630,
        alt: `${BRAND_NAME}: See which marketing produces signed leases`,
      },
    ],
  },
  // Google Search Console verification. Set NEXT_PUBLIC_GSC_VERIFICATION
  // in Vercel to the value GSC gives you (the content of the
  // <meta name="google-site-verification"> tag, NOT the full HTML).
  ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GSC_VERIFICATION,
        },
      }
    : {}),
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: portalConfig.brandName,
  url: portalConfig.appUrl,
  description:
    `${portalConfig.brandName} is a leasing intelligence platform for real estate operators. It tracks every marketing signal, attributes spend to lease signings, and tells operators what to do next.`,
  contactPoint: {
    "@type": "ContactPoint",
    email: portalConfig.contactEmail,
    contactType: "sales",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  for (const href of FONT_PRELOADS) {
    preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  // DECISION: Always wrap with ClerkProvider so components deeper in the tree
  // that use Clerk hooks (e.g., PostHogUserIdentifier, auth-aware navigation)
  // can prerender safely. Clerk handles missing env keys with a warning rather
  // than a crash. Conditional wrapping broke `/not-found` prerender when
  // Clerk env vars weren't set.
  return (
    <ClerkProvider>
      <html
        lang="en"
        className="scroll-smooth"
      >
        <body
          className="antialiased bg-background text-foreground"
          style={{
            fontFamily: "var(--font-sans)",
          }}
        >
          {/* GTM <noscript> fallback must be the FIRST child of <body>
              per Google's install guide. */}
          <GoogleTagManagerNoScript />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: serializeJsonLd(organizationSchema),
            }}
          />
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-ink focus:text-white focus:font-mono focus:text-sm"
          >
            Skip to main content
          </a>
          {/* CalDemoProvider mounts the Cal.com namespace + pre-warms the
              embed so every "Book a demo" CTA opens an inline modal
              instead of redirecting away. The provider lives ABOVE the
              page tree so opening + closing the modal preserves scroll
              position and analytics attribution. */}
          <PostHogProvider>
            <CalDemoProvider>{children}</CalDemoProvider>
          </PostHogProvider>
          <Toaster />
          <PlatformOnly>
            <CrispChat />
            <GoogleTags />
          </PlatformOnly>
          <Analytics />
          <SpeedInsights />
        </body>
      </html>
    </ClerkProvider>
  );
}
