import test from "node:test";
import assert from "node:assert/strict";
import { findUniquePreviewAccessApp, hasPagesPreviewDestination, collectCloudflarePages } from "../scripts/provision-preview-access.mjs";

const PRODUCTION_DOMAIN = "ai-creation-universe.pages.dev";
const PREVIEW_DOMAIN = "*.ai-creation-universe.pages.dev";
const app = {
  id: "pages-access-app",
  domain: PRODUCTION_DOMAIN,
  destinations: [{ type: "preview_worker", uri: PREVIEW_DOMAIN }]
};

test("recognizes the root Pages Access app through its separate Preview destination", () => {
  assert.equal(hasPagesPreviewDestination(app), true);
  assert.equal(findUniquePreviewAccessApp([app, { id: "other", domain: "other.example.com" }]), app);
});

test("does not mistake a root production app without a Preview destination for Preview protection", () => {
  assert.equal(hasPagesPreviewDestination({ ...app, destinations: [] }), false);
  assert.throws(() => findUniquePreviewAccessApp([{ id: "root-only", domain: PRODUCTION_DOMAIN }]), /did not expose a unique Pages Preview destination/);
});

test("rejects a Preview wildcard attached to the wrong destination type or hostname", () => {
  assert.equal(hasPagesPreviewDestination({ ...app, destinations: [{ type: "public", uri: PREVIEW_DOMAIN }] }), false);
  assert.equal(hasPagesPreviewDestination({ ...app, destinations: [{ type: "preview_worker", uri: "other.pages.dev" }] }), false);
});

test("fails closed when Preview destination matching is ambiguous or the app ID is missing", () => {
  assert.throws(() => findUniquePreviewAccessApp([app, { ...app, id: "second-app" }]), /Multiple Cloudflare Access applications/);
  assert.throws(() => findUniquePreviewAccessApp([{ ...app, id: " " }]), /no valid ID/);
});

test("collects every Cloudflare page before security evaluation", async () => {
  const requested = [];
  const records = await collectCloudflarePages(async page => {
    requested.push(page);
    return { result: [{ id: "record-" + page }], result_info: { page, total_pages: 2 } };
  }, "apps");
  assert.deepEqual(requested, [1, 2]);
  assert.deepEqual(records.map(item => item.id), ["record-1", "record-2"]);
});

test("supports Cloudflare list responses wrapped in a named result array", async () => {
  const records = await collectCloudflarePages(async page => ({
    result: { apps: [{ id: "wrapped-" + page }] }, result_info: { page, total_pages: 1 }
  }), "apps");
  assert.deepEqual(records, [{ id: "wrapped-1" }]);
});

test("accepts only an empty first page with zero reported pages", async () => {
  assert.deepEqual(await collectCloudflarePages(async () => ({ result: [], result_info: { total_pages: 0 } }), "apps"), []);
});

test("fails closed on invalid or incomplete Cloudflare pagination metadata", async () => {
  await assert.rejects(() => collectCloudflarePages(async () => ({ result: [], result_info: { total_pages: 101 } }), "apps"), /invalid or excessive page count/);
  await assert.rejects(() => collectCloudflarePages(async () => ({ result: [] }), "apps"), /omitted pagination metadata/);
  await assert.rejects(() => collectCloudflarePages(async page => ({
    result: page === 1 ? [{ id: "first" }] : [], result_info: { total_pages: 2 }
  }), "apps"), /ended before all reported pages/);
});

test("fails closed when Cloudflare changes total_pages between list responses", async () => {
  const requested = [];
  await assert.rejects(() => collectCloudflarePages(async page => {
    requested.push(page);
    return { result: [{ id: "record-" + page }], result_info: { page, total_pages: page === 1 ? 3 : 1 } };
  }, "apps"), /pagination metadata changed between pages/);
  assert.deepEqual(requested, [1, 2]);
});
