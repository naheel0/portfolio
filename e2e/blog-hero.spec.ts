import { test, expect } from "@playwright/test";

test("blog featured card renders cover-then-paper layout", async ({ page }) => {
  await page.goto("/blog");

  // Featured card exists
  const featured = page.locator(".blog-featured");
  await expect(featured).toBeVisible();

  // Cover image sits on top of the card, above the text (see blog/DESIGN.md).
  const media = featured.locator(".blog-featured-media");
  await expect(media).toBeVisible();

  // Big ink title on paper, below the cover
  const title = featured.locator(".blog-featured-title");
  await expect(title).toBeVisible();
  await expect(title).toHaveText(/\w/);

  // Description
  const desc = featured.locator(".blog-featured-desc");
  await expect(desc).toBeVisible();

  // Stat chips
  const stats = featured.locator(".blog-stat");
  await expect(stats.first()).toBeVisible();
  await expect(stats.nth(1)).toBeVisible();

  // Tags as kicker above the title
  const kicker = featured.locator(".blog-featured-kicker");
  await expect(kicker).toBeVisible();

  // Design is "no overlay/scrim": paper card with ink text, not light text on
  // a dark image scrim. This assertion previously expected the old overlay.
  const body = featured.locator(".blog-featured-body");
  await expect(body).toHaveCSS("color", "rgb(16, 32, 29)");
  await expect(featured).toHaveCSS("background-color", "rgb(247, 247, 242)");

  // Cover renders above the body in document flow
  const mediaBox = await media.boundingBox();
  const bodyBox = await body.boundingBox();
  expect(mediaBox!.y).toBeLessThan(bodyBox!.y);

  // Back button present
  const back = page.locator(".portal-back");
  await expect(back).toBeVisible();
});

test("blog post page renders hero cover and body", async ({ page }) => {
  await page.goto("/blog");

  // Click first featured article
  await page.locator(".blog-featured").first().click();

  // The loading skeleton is also a `.post-page` (main), so scope to the
  // article to avoid matching it during navigation.
  const article = page.locator("article.post-page");
  await expect(article).toBeVisible();
  await expect(article.locator(".post-title")).toBeVisible();

  // Cover image present
  await expect(article.locator(".post-cover")).toBeVisible();

  // Back link present
  await expect(article.locator(".post-back")).toBeVisible();
});
