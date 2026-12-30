const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const KEY_LOCATION = "https://naheel.me/2c39b93793ea4f6586985050c32818b1.txt";
const SITE_ORIGIN = "https://naheel.me";
const MAX_URLS_PER_REQUEST = 10_000;

export interface IndexNowBatchResult {
  status: number;
  urlCount: number;
}

function readKey(): string {
  if (typeof window !== "undefined") {
    throw new Error("IndexNow submissions are only available on the server.");
  }

  const key = process.env.INDEXNOW_KEY;
  if (!key || !/^[a-f\d]{8,128}$/i.test(key)) {
    throw new Error("INDEXNOW_KEY must be configured as an 8–128 character hexadecimal key.");
  }
  return key;
}

export function validateIndexNowUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid IndexNow URL.");
  }

  if (
    url.protocol !== "https:" ||
    url.origin !== SITE_ORIGIN ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(`IndexNow URLs must be canonical HTTPS URLs on ${SITE_ORIGIN} without query strings or fragments.`);
  }

  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

export async function submitIndexNow(urls: string[]): Promise<IndexNowBatchResult[]> {
  const key = readKey();
  const uniqueUrls = [...new Set(urls.map(validateIndexNowUrl))];
  if (uniqueUrls.length === 0) return [];

  const results: IndexNowBatchResult[] = [];
  for (let offset = 0; offset < uniqueUrls.length; offset += MAX_URLS_PER_REQUEST) {
    const urlList = uniqueUrls.slice(offset, offset + MAX_URLS_PER_REQUEST);
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "naheel.me",
        key,
        keyLocation: KEY_LOCATION,
        urlList,
      }),
    });

    if (response.status !== 200 && response.status !== 202) {
      throw new Error(`IndexNow rejected a batch of ${urlList.length} URL(s) with HTTP ${response.status}.`);
    }

    console.info(`IndexNow accepted ${urlList.length} URL(s) (HTTP ${response.status}).`);
    results.push({ status: response.status, urlCount: urlList.length });
  }

  return results;
}
