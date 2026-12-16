import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourcePromise = readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Pages and shared publishing resolve Owner Key through the project-scoped adapter", async () => {
  const source = await sourcePromise;
  const start = source.indexOf("const publishWebsite =");
  const end = source.indexOf("const manageSharedDomain =", start);
  assert.ok(start >= 0 && end > start, "publishWebsite handler must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /createWebsiteOwnerRequest\(\)/);
  assert.match(handler, /url: publishUrl/);
  assert.match(handler, /credentialMode: "body"/);
  assert.doesNotMatch(handler, /ownerKey:\s*website\.ownerKey/);
  assert.doesNotMatch(handler, /fetch\("\/api\/publish-(?:shared-)?website",\s*\{\s*method:\s*"POST"/);
});

test("Pages and shared custom-domain actions use the owner request adapter", async () => {
  const source = await sourcePromise;
  const sharedStart = source.indexOf("const manageSharedDomain =");
  const pagesStart = source.indexOf("const addCustomDomain =", sharedStart);
  const loadStart = source.indexOf("const saveCloudProject =", pagesStart);
  assert.ok(sharedStart >= 0 && pagesStart > sharedStart && loadStart > pagesStart);
  const handlers = source.slice(sharedStart, loadStart);
  assert.equal((handlers.match(/createWebsiteOwnerRequest\(\)\(/g) || []).length, 3);
  assert.match(handlers, /url: "\/api\/shared-domain"/);
  assert.equal((handlers.match(/url: "\/api\/custom-domain"/g) || []).length, 2);
  assert.match(handlers, /credentialMode: "body"/);
  assert.doesNotMatch(handlers, /ownerKey:\s*website\.ownerKey/);
  assert.doesNotMatch(handlers, /fetch\("\/api\/(?:shared-domain|custom-domain)"/);
});

test("direct cloud-load flow keeps the loaded editor state free of Owner Key", async () => {
  const source = await sourcePromise;
  assert.match(source, /const loaded = \{ \.\.\.normalizeWebsite\(\{ \.\.\.data\.project, ownerKey: "" \}, website\), ownerKey: "" \};/);
});
