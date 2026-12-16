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

test("cloud shortcut index stores project metadata without Owner Keys", async () => {
  const source = await sourcePromise;
  const initStart = source.indexOf("const [cloudProjects, setCloudProjects] = useState(() => {");
  const initEnd = source.indexOf("const [showCloudProjects", initStart);
  assert.ok(initStart >= 0 && initEnd > initStart);
  const initializer = source.slice(initStart, initEnd);
  assert.match(initializer, /projectId: item\.projectId/);
  assert.doesNotMatch(initializer, /ownerKey/);
  const persistStart = source.indexOf('localStorage.setItem("acu-website-cloud-project-index"');
  assert.ok(persistStart >= 0);
  assert.match(source.slice(persistStart - 350, persistStart + 120), /ownerKey:\s*_privateOwnerKey/);
  const rememberStart = source.indexOf("const rememberCloudProject =");
  const rememberEnd = source.indexOf("const forgetCloudProject", rememberStart);
  const remember = source.slice(rememberStart, rememberEnd);
  assert.match(remember, /projectId:\s*project\.projectId/);
  assert.doesNotMatch(remember, /ownerKey/);
  const openStart = source.indexOf("const openCloudProjectEntry =");
  const openEnd = source.indexOf("const cloudProjectAction =", openStart);
  assert.match(source.slice(openStart, openEnd), /beginOwnerKeyReentry\(entry\.projectId\)/);
});
