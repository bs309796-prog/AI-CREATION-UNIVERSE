import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("AI quality review is an explicit user action and sends the sanitized website payload", () => {
  assert.match(source, /onClick=\{requestAIQualityReview\}/);
  assert.match(source, /mode: "qualityReview"/);
  assert.match(source, /createAIRevisionPayload\(current\)/);
  assert.match(source, /getPlatformAuthHeaders\(\)/);
});

test("AI quality suggestions are restricted to safe text fields and existing targets", () => {
  assert.match(source, /new Set\(\["seoTitle", "seoDescription"\]\)/);
  assert.match(source, /new Set\(\["title", "subtitle", "content", "buttonText", "imageAlt"\]\)/);
  assert.match(source, /current\.pages\.find\(item => item\.id === finding\.pageId\)/);
  assert.match(source, /finding\.suggestedValue === finding\.currentValue/);
  assert.match(source, /target\[finding\.field\] \|\| ""\) !== finding\.currentValue/);
});

test("AI repair requires a separate confirmation and rejects stale targets", () => {
  assert.match(source, /onClick=\{\(\) => setPendingQualityFix\(item\)\}/);
  assert.match(source, /onClick=\{applyPendingQualityFix\}/);
  assert.match(source, /onClick=\{discardPendingQualityFix\}/);
  assert.match(source, /replaceWebsiteAndResetHistory\(revised\)/);
  assert.match(source, /Website इस सुझाव के बाद बदल चुकी है। पुराना सुझाव लागू नहीं किया गया।/);
});

test("AI quality review UI explains the repair boundary and shows before/after text", () => {
  assert.match(source, /AI Quality &amp; Accessibility Review/);
  assert.match(source, /URLs, code, styles, forms, IDs and account settings cannot be changed/);
  assert.match(source, /item\.currentValue/);
  assert.match(source, /item\.suggestedValue/);
  assert.match(source, /Confirm &amp; Apply Fix/);
});
