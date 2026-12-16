import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const smoke = readFileSync(new URL("../scripts/preview-smoke.mjs", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/website-studio-validation.yml", import.meta.url), "utf8");

test("Preview smoke defaults to the active Website Studio Step 1 branch URL", () => {
  assert.ok(smoke.includes('process.env.PREVIEW_BASE_URL || "https://ws-micro-010-retention-regre.ai-creation-universe.pages.dev"'));
  assert.ok(smoke.includes('parsedBaseUrl.protocol !== "https:"'));
  assert.ok(smoke.includes('parsedBaseUrl.hostname.endsWith(".ai-creation-universe.pages.dev")'));
});

test("Preview smoke fails when configured Cloudflare Access credentials are rejected", () => {
  const accessStart = smoke.indexOf('if (/Cloudflare Access/i.test(pageTitle)');
  const appShellStart = smoke.indexOf('if (!/AI Creation Universe/i.test(pageTitle)', accessStart);
  assert.notEqual(accessStart, -1);
  assert.notEqual(appShellStart, -1);
  const accessHandling = smoke.slice(accessStart, appShellStart);
  assert.ok(accessHandling.includes("throw permanentError("));
  assert.ok(!accessHandling.includes("process.exit(0)"), "Access rejection must never be treated as a successful skip");
  assert.ok(smoke.includes("if (!hasAccessServiceToken)"));
  assert.ok(smoke.includes("Authenticated Preview smoke requires both"));
});

test("Step 1 push validation runs the authenticated Preview smoke check", () => {
  assert.ok(workflow.includes("github.event_name == 'push'"));
  assert.ok(workflow.includes("github.ref == 'refs/heads/ws-micro-010-retention-regression-tests'"));
  assert.ok(workflow.includes("PREVIEW_BASE_URL: https://ws-micro-010-retention-regre.ai-creation-universe.pages.dev"));
  assert.ok(workflow.includes("CF_ACCESS_CLIENT_ID: ${{ secrets.CF_ACCESS_CLIENT_ID }}"));
  assert.ok(workflow.includes("CF_ACCESS_CLIENT_SECRET: ${{ secrets.CF_ACCESS_CLIENT_SECRET }}"));
});

test("Preview smoke includes safe response diagnostics for HTTP 403 failures", () => {
  assert.ok(smoke.includes('page.headers.get("cf-ray")'));
  assert.ok(smoke.includes('page.headers.get("server")'));
  assert.ok(smoke.includes('new URL(page.url).host'));
  assert.ok(smoke.includes('body.slice(0, 350)'));
});

test("Preview smoke verifies the enabled isolated D1 health endpoint without legacy tournament tables", () => {
  assert.ok(smoke.includes('new URL("/api/preview-health", baseUrl)'));
  assert.ok(smoke.includes("apiData.previewDatabaseIsolated !== true"));
  assert.ok(smoke.includes("apiData.databaseAvailable !== true"));
  assert.ok(!smoke.includes('new URL("/api/tournaments", baseUrl)'));
});
