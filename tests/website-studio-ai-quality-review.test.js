import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Website Studio offers an AI quality review with explicit advisory-only repair guidance", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /Get AI Quality & Accessibility Suggestions/);
  assert.match(source, /mode: "qualityReview"/);
  assert.match(source, /AI has not changed your website/);
  assert.match(source, /Suggested repair:/);
  assert.match(source, /setAiQualityFindings\(data\.findings\)/);
});

test("AI quality review payload excludes private project identity, Owner Key and custom code", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const reviewWebsite = {");
  const end = source.indexOf("if (JSON.stringify(reviewWebsite).length", start);
  assert.ok(start >= 0 && end > start);
  const payloadBuilder = source.slice(start, end);
  assert.doesNotMatch(payloadBuilder, /ownerKey|projectId|customCode|integrations|publishedUrl/);
  assert.match(payloadBuilder, /pages: website\.pages/);
});
