# IndexNow setup

This integration sends canonical `https://naheel.me` URLs to
`https://api.indexnow.org/indexnow` from server-side code only. An IndexNow
acceptance response means the URL was received; it does not guarantee crawling
or indexing.

## Keys and verification

Set `INDEXNOW_KEY` to the hexadecimal value already present in
`public/2c39b93793ea4f6586985050c32818b1.txt`, without its trailing newline.
This existing public Bing
verification file is reused as IndexNow's `keyLocation`; no key file is
generated or added. The public TXT file is required by the protocol. The key is
never included in browser JavaScript or workflow logs.

Set `NEXT_PUBLIC_SITE_URL=https://naheel.me` so page canonicals, sitemap, and
robots all use the same production origin. The existing `app/sitemap.ts` and
`app/robots.ts` remain the only sitemap and robots implementations.

## Vercel configuration

In **Vercel → Project → Settings → Environment Variables**, add:

| Name | Value | Environments |
| --- | --- | --- |
| `INDEXNOW_KEY` | Existing Bing TXT token without its trailing newline | Production and Preview |
| `NEXT_PUBLIC_SITE_URL` | `https://naheel.me` | Production and Preview |

Use the normal Next.js build command and redeploy after configuring the
variables. Verify that
`https://naheel.me/2c39b93793ea4f6586985050c32818b1.txt` returns the exact key
text.

## GitHub Actions

Add a repository Actions secret named `INDEXNOW_KEY` with the same exact value.
The `IndexNow` workflow runs after a successful Vercel `Production` deployment,
hourly to detect changes made in the external portfolio CMS or Dev.to without a
new deployment, and manually through **Actions → IndexNow → Run workflow**.

The workflow compares the sitemap with its previous successful run's artifact.
New URLs and URLs whose `lastmod` changed are submitted; URLs removed from the
sitemap are submitted as deleted URLs only after the canonical page returns
HTTP 404 or 410. Its initial run submits the current sitemap once to establish
a baseline. Snapshot artifacts are retained for seven days; the hourly schedule
keeps the comparison baseline current.

The existing sitemap uses the CMS/Dev.to modification dates for dynamic pages.
For copy-only changes to `/` or `/resume`, keep the existing
`SITE_LAST_UPDATED` date in `src/app/sitemap.ts` accurate so the workflow
detects the change.

For a manual run on `main`, `urls` accepts existing canonical URLs (one per
line), and `deleted_urls` accepts URLs that have been removed (one per line).
Leave both empty to submit sitemap changes since the previous snapshot.
Added/updated URLs must appear in the live sitemap; deleted URLs must be absent
from the sitemap and return HTTP 404 or 410.

## Manual submission from a server

The server-only utility can be called from a Node.js server context:

```ts
import { submitIndexNow } from "@/lib/indexnow";

await submitIndexNow([
  "https://naheel.me/",
  "https://naheel.me/blog",
]);
```

It removes duplicates, rejects non-canonical or external URLs, splits batches
at the 10,000-URL IndexNow limit, and accepts HTTP 200 or 202. Do not import it
into client components or log the key.

## Tests and troubleshooting

Run the focused tests with:

```sh
node --experimental-strip-types --test tests/indexnow.test.mjs
```

Common failures:

- **Workflow reports invalid/missing `INDEXNOW_KEY`:** configure the exact
  hexadecimal key in GitHub and Vercel, then redeploy.
- **Verification fails:** compare the response body at
  `/2c39b93793ea4f6586985050c32818b1.txt` with the hexadecimal key configured
  in Vercel and GitHub, excluding the file's trailing newline.
- **Workflow does not run on deploy:** verify that Vercel creates a GitHub
  `Production` deployment and that its final deployment status is `success`.
- **No URL submitted:** the sitemap may not have changed since the previous
  snapshot. Check `lastmod` for updated content and wait for the hourly poll.
- **IndexNow rejects a batch:** inspect the HTTP status in the action log.
  The key is never printed; check key verification and that submitted URLs
  use the canonical `https://naheel.me` origin.
