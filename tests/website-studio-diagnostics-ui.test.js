import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio diagnostics exposes the latest save operation duration and outcome", () => {
  assert.match(source, /latestSaveDiagnostic\?\.durationMs/);
  assert.match(source, /latestSaveDiagnostic\.outcome/);
  assert.match(source, /operation-time proxy, not UI paint timing/);
});

test("Website Studio diagnostics exposes the latest Quality Check duration and budget status", () => {
  assert.match(source, /latestQualityDiagnostic\?\.durationMs/);
  assert.match(source, /latestQualityDiagnostic\.outcome/);
  assert.match(source, /WEBSITE_STUDIO_PERFORMANCE_BUDGETS\.qualityCheckMs/);
});

test("diagnostic timing display uses only allowlisted in-memory event snapshots", () => {
  assert.match(source, /diagnosticsRef\.current\?\.snapshot\(\)/);
  assert.doesNotMatch(source, /latestSaveDiagnostic\.(?:projectName|projectId|ownerKey|email|url)/i);
});
