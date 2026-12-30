import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const { submitIndexNow, validateIndexNowUrl } = await import("../src/lib/indexnow.ts");
const siteOrigin = "https://naheel.me";
const snapshotPath = resolve(process.env.INDEXNOW_SNAPSHOT_PATH || ".indexnow-snapshot.json");

function parseSitemap(xml) {
  const entries = new Map();
  for (const match of xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)) {
    const location = match[1].match(/<loc>([\s\S]*?)<\/loc>/i)?.[1]?.trim();
    if (!location) continue;
    const loc = validateIndexNowUrl(location.replaceAll("&amp;", "&"));
    const lastModified = match[1].match(/<lastmod>([\s\S]*?)<\/lastmod>/i)?.[1]?.trim() || "";
    entries.set(loc, lastModified);
  }
  return entries;
}

async function getCurrentSitemapUrl() {
  if (process.env.GITHUB_EVENT_NAME !== "deployment_status") {
    return new URL("/sitemap.xml", siteOrigin).toString();
  }

  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  if (event.deployment?.environment?.toLowerCase() !== "production" || event.deployment_status?.state !== "success") {
    throw new Error("IndexNow deployment notifications require a successful production deployment.");
  }

  const target = event.deployment_status.target_url || "https://naheel.me";
  const deploymentUrl = new URL(target);
  if (
    deploymentUrl.protocol !== "https:" ||
    deploymentUrl.username ||
    deploymentUrl.password ||
    (deploymentUrl.hostname !== "naheel.me" && !deploymentUrl.hostname.endsWith(".vercel.app"))
  ) {
    throw new Error("The production deployment URL must use naheel.me or a Vercel deployment hostname.");
  }

  return new URL("/sitemap.xml", deploymentUrl.origin).toString();
}

async function fetchSitemap(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/xml, text/xml" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Could not fetch the production sitemap (HTTP ${response.status}).`);
  return parseSitemap(await response.text());
}

function parseManualUrls(value) {
  return value.split(/[\r\n,]+/).map((url) => url.trim()).filter(Boolean);
}

async function verifyUrlsExist(urls) {
  for (let offset = 0; offset < urls.length; offset += 10) {
    await Promise.all(urls.slice(offset, offset + 10).map(async (url) => {
      const response = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok || new URL(response.url).origin !== siteOrigin) {
        throw new Error(`IndexNow URL is not available on the canonical site (HTTP ${response.status}).`);
      }
    }));
  }
}

async function verifyUrlsDeleted(urls) {
  const deleted = new Set();
  for (let offset = 0; offset < urls.length; offset += 10) {
    await Promise.all(urls.slice(offset, offset + 10).map(async (url) => {
      const response = await fetch(url, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status >= 500) {
        throw new Error(`Could not confirm URL removal (HTTP ${response.status}).`);
      }
      if (response.status === 404 || response.status === 410) deleted.add(url);
    }));
  }
  return deleted;
}

const currentSitemapUrl = await getCurrentSitemapUrl();
const currentEntries = await fetchSitemap(currentSitemapUrl);
const manualUrls = parseManualUrls(process.env.INDEXNOW_URLS || "");
const manualDeletedUrls = parseManualUrls(process.env.INDEXNOW_DELETED_URLS || "");
const manualMode = manualUrls.length > 0 || manualDeletedUrls.length > 0;
let previousEntries = new Map();

let submittedUrls;
let snapshotEntries;
if (manualMode) {
  const urlsNotInSitemap = manualUrls.map(validateIndexNowUrl).filter((url) => !currentEntries.has(url));
  if (urlsNotInSitemap.length > 0) {
    throw new Error(`Manual submissions must exist in the current sitemap; ${urlsNotInSitemap.length} URL(s) did not.`);
  }
  const deletedUrlsStillInSitemap = manualDeletedUrls.map(validateIndexNowUrl).filter((url) => currentEntries.has(url));
  if (deletedUrlsStillInSitemap.length > 0) {
    throw new Error(`Manual deleted URLs must be absent from the current sitemap; ${deletedUrlsStillInSitemap.length} URL(s) remain.`);
  }
  const manualDeleted = manualDeletedUrls.map(validateIndexNowUrl);
  const confirmedDeleted = await verifyUrlsDeleted(manualDeleted);
  if (confirmedDeleted.size !== manualDeleted.length) {
    throw new Error("Manual deleted URLs must return HTTP 404 or 410 before submission.");
  }
  submittedUrls = [...manualUrls, ...manualDeletedUrls];
  try {
    previousEntries = new Map(Object.entries(JSON.parse(readFileSync(snapshotPath, "utf8"))));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  snapshotEntries = new Map(previousEntries);
  for (const url of manualUrls.map(validateIndexNowUrl)) snapshotEntries.set(url, currentEntries.get(url));
  for (const url of manualDeletedUrls.map(validateIndexNowUrl)) snapshotEntries.delete(url);
} else {
  try {
    const previous = JSON.parse(readFileSync(snapshotPath, "utf8"));
    previousEntries = new Map(Object.entries(previous));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    console.info("No prior sitemap snapshot found; submitting the current sitemap once to initialize tracking.");
  }

  const changed = [...currentEntries].filter(([url, lastModified]) =>
    !previousEntries.has(url) || previousEntries.get(url) !== lastModified
  ).map(([url]) => url);
  const removed = [...previousEntries.keys()].filter((url) => !currentEntries.has(url));
  const confirmedRemoved = await verifyUrlsDeleted(removed);
  const relatedPages = new Set();
  for (const url of [...changed, ...confirmedRemoved]) {
    const path = new URL(url).pathname;
    if (path.startsWith("/blog/")) relatedPages.add(`${siteOrigin}/blog`);
    if (path.startsWith("/projects/")) relatedPages.add(siteOrigin);
  }
  submittedUrls = [...changed, ...confirmedRemoved, ...relatedPages];
  snapshotEntries = new Map(currentEntries);
  for (const url of removed) {
    if (!confirmedRemoved.has(url)) snapshotEntries.set(url, previousEntries.get(url));
  }
}

const existingUrls = [...new Set(submittedUrls.map(validateIndexNowUrl).filter((url) => currentEntries.has(url)))];
await verifyUrlsExist(existingUrls);
writeFileSync(snapshotPath, JSON.stringify(Object.fromEntries(snapshotEntries), null, 2));

if (submittedUrls.length === 0) {
  console.info("IndexNow: no sitemap changes to submit.");
} else {
  const results = await submitIndexNow(submittedUrls);
  console.info(`IndexNow submission complete: ${results.reduce((count, result) => count + result.urlCount, 0)} URL(s) across ${results.length} request(s).`);
}
