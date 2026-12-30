import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://deepdown-games.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "DeepDown — Tactile Guessing, Scale & Friend Duel Games",
    template: "%s · DeepDown",
  },
  description:
    "A zero-signup collection of tactile daily & friend games. Dive for the rarest valid answers in Deep Cut, calibrate real dimensions in True Scale, or duel friends head-to-head across India and International modes.",
  keywords: [
    "DeepDown",
    "Deep Cut",
    "rarity trivia game",
    "Krillion alternative",
    "India trivia game",
    "size estimator game",
    "multiplayer trivia duel",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "DeepDown",
    title: "DeepDown — Tactile Guessing, Scale & Friend Duel Games",
    description:
      "7-question rarity trivia, precision scale estimation, and live friend duels in India and International modes. No signup required.",
  },
  twitter: {
    card: "summary_large_image",
    title: "DeepDown — Tactile Guessing, Scale & Friend Duel Games",
    description:
      "7-question rarity trivia, precision scale estimation, and live friend duels. Zero signup.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0d0f13",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="font-sans antialiased selection:bg-[#c49d56]/30 selection:text-[#f5ebd6]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-[#e2c588] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#111]"
        >
          Skip to main content
        </a>
        <div className="film-grain-overlay" aria-hidden="true" />
        <div className="studio-vignette" aria-hidden="true" />
        <div className="relative z-10 flex min-h-screen flex-col">
          <SiteHeader />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
