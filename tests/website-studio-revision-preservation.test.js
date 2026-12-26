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
    assert.ok(handler.includes(field + ": current." + field), field + " must remain attached to the current project");
  }
  assert.ok(handler.includes("const revised = normalizeWebsite({"));
  assert.ok(handler.includes("...current"));
  assert.ok(handler.includes("pages: revisedPages"));
  assert.ok(handler.includes("current.pages[pageIndex]"));
  assert.ok(handler.includes("previousPage?.sections?.[sectionIndex]"));
});
