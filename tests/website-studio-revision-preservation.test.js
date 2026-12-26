import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const start = source.indexOf("const reviseWebsiteWithAI = async");
const end = source.indexOf("const generateCodeWebsite = async", start);
const handler = source.slice(start, end);

test("AI revision merges current project identity and user-managed settings after content edits", () => {
  assert.ok(start >= 0 && end > start, "revision handler must be present");
  for (const field of [
    "projectId", "ownerKey", "publishedUrl", "hostingProvider",
    "customDomain", "sharedDomain", "customCode", "header", "footer"
  ]) {
    assert.match(handler, new RegExp(field + ": current\\." + field));
  }
  assert.match(handler, /const revised = normalizeWebsite\\(\\{/);
  assert.match(handler, /\.\.\.current/);
  assert.match(handler, /pages: revisedPages/);
  assert.match(handler, /const previousPage = current\\.pages\\.find/);
  assert.match(handler, /current\\.pages\\[pageIndex\\]/);
  assert.match(handler, /previousPage\\?\\.sections\\?\\[sectionIndex\\]/);
});
