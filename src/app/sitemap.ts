import { MetadataRoute } from "next";
import { getProjects, getSettings, getDevtoArticles } from "@/lib/api";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.naheel.me";

// Bump this by hand when the copy on the static pages (/, /blog, /resume)
// actually changes. A `lastmod` regenerated on every request is indistinguishable
// from noise, and Google ignores it when it can't be trusted.
const SITE_LAST_UPDATED = new Date("2026-12-08T00:00:00.000Z");

// Regenerate hourly so Vercel can cache the XML instead of rebuilding it per hit.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    { url: BASE_URL,                   lastModified: SITE_LAST_UPDATED, changeFrequency: "monthly", priority: 1.0 },
    { url: `${BASE_URL}/blog`,         lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE_URL}/resume`,       lastModified: SITE_LAST_UPDATED, changeFrequency: "monthly", priority: 0.9 },
  ];

  const projects = await getProjects();
  const projectEntries: MetadataRoute.Sitemap = projects.filter((p) => p.showDetailPage).map((p) => ({
      url: `${BASE_URL}/projects/${p.slug}`,
      // Prefer the CMS's own timestamp when it supplies one.
      lastModified: p.updatedAt ? new Date(p.updatedAt) : SITE_LAST_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    }));

  const settings = await getSettings();
  const articles = await getDevtoArticles(settings.devtoUsername);
  const articleEntries: MetadataRoute.Sitemap = articles
    .filter((a) => a.slug)
    .map((a) => ({
      url: `${BASE_URL}/blog/${a.slug}`,
      lastModified: new Date(a.published_at),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));

  return [...staticEntries, ...projectEntries, ...articleEntries];
}
