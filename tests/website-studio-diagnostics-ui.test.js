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

test("Website Studio diagnostics stay opt-in, in-memory and exclude identifying or tracking data", () => {
  assert.match(source, /Diagnostics stay in this page's memory\. Nothing is uploaded or saved\./);
  assert.match(source, /A copied report contains aggregate timings and allowlisted operation outcomes only/);
  assert.match(source, /excludes website content, prompts, project names or IDs, Owner Keys, account details, cookies, tokens, IP addresses, URLs and form contents/);
  assert.doesNotMatch(source, /(?:gtag\s*\(|googletagmanager\.com|google-analytics\.com|connect\.facebook\.net\/.*fbevents|fbq\s*\()/i);
});

test("Website Studio store marketing consent is explicitly optional and defaults to no consent", async () => {
  const studio = await readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(studio, /Optional: save my consent to receive product updates and offers by email/);
  assert.match(studio, /marketingEmailConsent:f\.get\("marketingEmailConsent"\)==="on"/);
  assert.match(studio, /Email delivery: not configured/);
});
