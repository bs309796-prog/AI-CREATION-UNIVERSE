import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/preview-health.js";

const fakeDb = { prepare() { return {}; } };

test("Preview health confirms a bound and explicitly isolated Preview D1", async () => {
  const response = await onRequestGet({
    request: new Request("https://website-studio-step1-editor-accessibility.ai-creation-universe.pages.dev/api/preview-health"),
    env: { DB: fakeDb, PREVIEW_DB_ISOLATED: "true" }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.deepEqual(await response.json(), {
    success: true,
    preview: true,
    databaseAvailable: true,
    previewDatabaseIsolated: true
  });
});

test("Preview health remains unavailable until isolated D1 opt-in is explicit", async () => {
  const response = await onRequestGet({
    request: new Request("https://branch.ai-creation-universe.pages.dev/api/preview-health"),
    env: { DB: fakeDb }
  });
  assert.equal(response.status, 503);
  const data = await response.json();
  assert.equal(data.success, false);
  assert.equal(data.preview, true);
  assert.equal(data.databaseAvailable, true);
  assert.equal(data.previewDatabaseIsolated, false);
});

test("Preview health fails closed when the DB binding is missing", async () => {
  const response = await onRequestGet({
    request: new Request("https://branch.ai-creation-universe.pages.dev/api/preview-health"),
    env: { PREVIEW_DB_ISOLATED: "true" }
  });
  assert.equal(response.status, 503);
  const data = await response.json();
  assert.equal(data.success, false);
  assert.equal(data.databaseAvailable, false);
});

test("Production health is not mislabeled as Preview", async () => {
  const response = await onRequestGet({
    request: new Request("https://ai-creation-universe.pages.dev/api/preview-health"),
    env: { DB: fakeDb }
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.preview, false);
  assert.equal(data.databaseAvailable, true);
  assert.equal(data.previewDatabaseIsolated, true);
});


test("Preview health response exposes only coarse readiness flags, never host or environment secrets", async () => {
  const response = await onRequestGet({
    request: new Request("https://private-tenant-host.ai-creation-universe.pages.dev/api/preview-health"),
    env: {
      DB: fakeDb,
      PREVIEW_DB_ISOLATED: "true",
      DATABASE_URL: "PRIVATE_DATABASE_URL_SENTINEL",
      API_TOKEN: "PRIVATE_API_TOKEN_SENTINEL"
    }
  });
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(JSON.parse(body)).sort(), [
    "databaseAvailable", "preview", "previewDatabaseIsolated", "success"
  ]);
  assert.doesNotMatch(body, /private-tenant-host|PRIVATE_DATABASE_URL_SENTINEL|PRIVATE_API_TOKEN_SENTINEL/);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});
