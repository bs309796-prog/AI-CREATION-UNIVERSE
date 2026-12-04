import test from "node:test";
import assert from "node:assert/strict";
import { findUniquePreviewAccessApp, collectCloudflarePages } from "../scripts/provision-preview-access.mjs";

const PRODUCTION_DOMAIN = "ai-creation-universe.pages.dev";
const app = { id: "pages-access-app", domain: PRODUCTION_DOMAIN };

test("finds the unique Pages Access app by its primary project hostname", () => {
  assert.equal(findUniquePreviewAccessApp([app, { id: "other", domain: "other.example.com" }]), app);
});

test("does not require Preview-tab metadata that the Access Apps API does not expose", () => {
  assert.equal(findUniquePreviewAccessApp([{ ...app, destinations: undefined }]).id, app.id);
});

test("fails closed when the project Access app is missing or duplicated", () => {
  assert.throws(() => findUniquePreviewAccessApp([]), /application was not found/);
  assert.throws(() => findUniquePreviewAccessApp([app, { ...app, id: "second-app" }]), /Multiple Cloudflare Access applications/);
});

test("fails closed when the matching application has no usable ID", () => {
  assert.throws(() => findUniquePreviewAccessApp([{ domain: PRODUCTION_DOMAIN }]), /no valid ID/);
  assert.throws(() => findUniquePreviewAccessApp([{ ...app, id: " " }]), /no valid ID/);
});

test("collects every Cloudflare page before returning results", async () => {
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
