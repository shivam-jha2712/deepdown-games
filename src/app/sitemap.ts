import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://deepdown-games.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    { path: "", priority: 1.0 },
    { path: "/games/deep-cut", priority: 0.9 },
    { path: "/games/size-estimator", priority: 0.9 },
    { path: "/games/rival-duel", priority: 0.85 },
    { path: "/scorecard", priority: 0.6 },
    { path: "/privacy", priority: 0.3 },
    { path: "/terms", priority: 0.3 },
  ];

  return routes.map((r) => ({
    url: `${siteUrl}${r.path}`,
    lastModified: new Date(),
    changeFrequency: r.path === "" || r.path.startsWith("/games") ? "daily" : "monthly",
    priority: r.priority,
  }));
}
