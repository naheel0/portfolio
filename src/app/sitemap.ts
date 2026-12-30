import { MetadataRoute } from "next";
import { getProjects, getSettings, getDevtoArticles } from "@/lib/api";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://naheel.me";

// Bump this by hand when the copy on the static pages (/, /resume)
// actually changes. A `lastmod` regenerated on every request is indistinguishable
// from noise, and Google ignores it when it can't be trusted.
const SITE_LAST_UPDATED = new Date("2026-12-08T00:00:00.000Z");

// Regenerate hourly so Vercel can cache the XML instead of rebuilding it per hit.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();
  const staticEntries: MetadataRoute.Sitemap = [
    { url: BASE_URL,                   lastModified: SITE_LAST_UPDATED, changeFrequency: "monthly", priority: 1.0 },
    { url: `${BASE_URL}/blog`,         lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly",  priority: 0.7 },
    { url: `${BASE_URL}/resume`,       lastModified: SITE_LAST_UPDATED, changeFrequency: "monthly", priority: 0.9 },
  ];
  for (const entry of staticEntries) entries.set(entry.url, entry);

  const projects = await getProjects();
  for (const project of projects) {
    if (!project.showDetailPage) continue;
    const modified = project.updatedAt ? new Date(project.updatedAt) : undefined;
    entries.set(`${BASE_URL}/projects/${encodeURIComponent(project.slug)}`, {
      url: `${BASE_URL}/projects/${encodeURIComponent(project.slug)}`,
      ...(modified && !Number.isNaN(modified.getTime()) ? { lastModified: modified } : {}),
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }

  const settings = await getSettings();
  const articles: Awaited<ReturnType<typeof getDevtoArticles>> = [];
  for (let page = 1; page <= 50; page++) {
    const pageArticles = await getDevtoArticles(settings.devtoUsername, page, 1000);
    articles.push(...pageArticles);
    if (pageArticles.length < 1000) break;
  }
  const latestArticleUpdate = articles.reduce((latest, article) => {
    const modified = new Date(article.edited_at || article.updated_at || article.published_at);
    return Number.isNaN(modified.getTime()) || modified <= latest ? latest : modified;
  }, SITE_LAST_UPDATED);
  entries.set(`${BASE_URL}/blog`, {
    url: `${BASE_URL}/blog`,
    lastModified: latestArticleUpdate,
    changeFrequency: "weekly",
    priority: 0.7,
  });
  for (const article of articles) {
    if (!article.slug) continue;
    const modified = new Date(article.edited_at || article.updated_at || article.published_at);
    const url = `${BASE_URL}/blog/${encodeURIComponent(article.slug)}`;
    entries.set(url, {
      url,
      ...(Number.isNaN(modified.getTime()) ? {} : { lastModified: modified }),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return [...entries.values()];
}
