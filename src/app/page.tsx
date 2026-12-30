import { HubClient } from "@/components/HubClient";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://deepdown-games.vercel.app";

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "DeepDown",
    url: siteUrl,
    description:
      "A zero-signup studio of tactile guessing, precision scale estimation, and friend duel games across India and International modes.",
    inLanguage: "en",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HubClient />
    </>
  );
}
