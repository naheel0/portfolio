import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { submitIndexNow, validateIndexNowUrl } from "../src/lib/indexnow.ts";

const key = readFileSync("public/2c39b93793ea4f6586985050c32818b1.txt", "utf8").trim();
const originalFetch = globalThis.fetch;

function mockResponse(status) {
  return { status, ok: status >= 200 && status < 300 };
}

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  delete process.env.INDEXNOW_KEY;
});

test("uses the existing public verification file containing the configured key", () => {
  assert.match(key, /^[a-f\d]{8,128}$/i);
  process.env.INDEXNOW_KEY = key;
});

test("submits the homepage and multiple unique URLs in one batch", async () => {
  process.env.INDEXNOW_KEY = key;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, ...options, body: JSON.parse(options.body) };
    return mockResponse(200);
  };

  const result = await submitIndexNow([
    "https://naheel.me",
    "https://naheel.me/blog",
    "https://naheel.me/blog/",
  ]);

  assert.equal(request.url, "https://api.indexnow.org/indexnow");
  assert.equal(request.body.host, "naheel.me");
  assert.equal(request.body.key, key);
  assert.equal(request.body.keyLocation, "https://naheel.me/2c39b93793ea4f6586985050c32818b1.txt");
  assert.deepEqual(request.body.urlList, ["https://naheel.me/", "https://naheel.me/blog"]);
  assert.deepEqual(result, [{ status: 200, urlCount: 2 }]);
});

test("accepts HTTP 202 responses", async () => {
  process.env.INDEXNOW_KEY = key;
  globalThis.fetch = async () => mockResponse(202);
  assert.deepEqual(await submitIndexNow(["https://naheel.me/resume"]), [{ status: 202, urlCount: 1 }]);
});

test("surfaces IndexNow API errors", async () => {
  process.env.INDEXNOW_KEY = key;
  globalThis.fetch = async () => mockResponse(500);
  await assert.rejects(submitIndexNow(["https://naheel.me/resume"]), /HTTP 500/);
});

test("rejects non-canonical or external URLs before making a request", async () => {
  process.env.INDEXNOW_KEY = key;
  let requested = false;
  globalThis.fetch = async () => {
    requested = true;
    return mockResponse(200);
  };

  assert.throws(() => validateIndexNowUrl("https://example.com/"), /canonical HTTPS URLs/);
  assert.throws(() => validateIndexNowUrl("http://naheel.me/"), /canonical HTTPS URLs/);
  assert.throws(() => validateIndexNowUrl("https://naheel.me/blog?preview=1"), /canonical HTTPS URLs/);
  await assert.rejects(submitIndexNow(["https://example.com/"]), /canonical HTTPS URLs/);
  assert.equal(requested, false);
});

test("rejects a missing or invalid key without sending a request", async () => {
  let requested = false;
  globalThis.fetch = async () => {
    requested = true;
    return mockResponse(200);
  };

  await assert.rejects(submitIndexNow(["https://naheel.me/"]), /INDEXNOW_KEY must be configured/);
  process.env.INDEXNOW_KEY = "not-a-hex-key";
  await assert.rejects(submitIndexNow(["https://naheel.me/"]), /INDEXNOW_KEY must be configured/);
  assert.equal(requested, false);
});

test("splits more than 10,000 URLs into protocol-sized requests", async () => {
  process.env.INDEXNOW_KEY = key;
  const batches = [];
  globalThis.fetch = async (_url, options) => {
    batches.push(JSON.parse(options.body).urlList.length);
    return mockResponse(202);
  };

  const urls = Array.from({ length: 10_001 }, (_, index) => `https://naheel.me/page-${index}`);
  assert.deepEqual(await submitIndexNow(urls), [
    { status: 202, urlCount: 10_000 },
    { status: 202, urlCount: 1 },
  ]);
  assert.deepEqual(batches, [10_000, 1]);
});
