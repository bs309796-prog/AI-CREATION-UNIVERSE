import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Pages Preview environment overrides DB and isolation flag without changing Production config", async () => {
  const config = JSON.parse(await read("../wrangler.jsonc"));
  const production = config.d1_databases.find(item => item.binding === "DB");
  const preview = config.env?.preview?.d1_databases?.find(item => item.binding === "DB");
  assert.notEqual(production.database_id, preview.database_id);
  assert.equal(production.database_name, "acu-main-db");
  assert.equal(preview.database_name, "acu-website-studio-preview-db");
  assert.equal(config.env.preview.vars.PREVIEW_DB_ISOLATED, "true");
  assert.equal(config.vars?.PREVIEW_DB_ISOLATED, undefined);
  assert.deepEqual(config.env.preview.ai, { binding: "AI" });
});

test("Preview middleware applies the D1 isolation guard to every API path and leaves static routes available", async () => {
  const middleware = await read("../functions/_middleware.js");
  assert.match(middleware, /pathname\.startsWith\("\/api\/"\) && !previewDatabaseIsolated\(request, env\)/);
  const tests = await read("../tests/preview-middleware.test.js");
  assert.match(tests, /blocks GET and mutation API routes before any handler runs/);
  assert.match(tests, /allows API routes only after explicit isolated D1 opt-in/);
  assert.match(tests, /leaves static routes and Production APIs unchanged/);
});

test("Preview health and smoke checks accept only HTTPS Pages hostname suffixes", async () => {
  const health = await read("../functions/api/preview-health.js");
  const smoke = await read("../scripts/preview-smoke.mjs");
  assert.match(health, /hostname\.endsWith\("\.ai-creation-universe\.pages\.dev"\)/);
  assert.match(smoke, /parsedBaseUrl\.protocol !== "https:"/);
  assert.match(smoke, /parsedBaseUrl\.hostname\.endsWith\("\.ai-creation-universe\.pages\.dev"\)/);
  assert.match(smoke, /apiData\.previewDatabaseIsolated !== true/);
});

test("Pages Preview hostname routes are covered by wildcard Access with owner and CI policies", async () => {
  const accessScript = await read("../scripts/provision-preview-access.mjs");
  const policyTests = await read("../tests/preview-access-policy.test.js");
  assert.match(accessScript, /const PREVIEW_DOMAIN = "\*\.ai-creation-universe\.pages\.dev"/);
  assert.match(accessScript, /hasOwnerPreviewAllowPolicy\(verifiedPolicies, OWNER_EMAIL\)/);
  assert.match(accessScript, /hasPreviewServiceAuthPolicy\(verifiedPolicies, SERVICE_TOKEN_ID\)/);
  assert.match(accessScript, /hasPreviewBypassPolicy\(verifiedPolicies\)/);
  assert.match(policyTests, /bypass policy is detected/);
  assert.match(policyTests, /broad or unrelated Service Auth policies fail closed/);
});

test("Preview Access override writes only Preview vars and read-backs exact Production and Preview D1 IDs", async () => {
  const script = await read("../scripts/provision-preview-access.mjs");
  assert.match(script, /deployment_configs:\s*\{\s*preview:\s*\{\s*env_vars:\s*previewVars\s*\}\s*\}/);
  assert.match(script, /afterPreview\.d1_databases\?\.DB\?\.id !== previewDatabase\.uuid/);
  assert.match(script, /afterProduction\.d1_databases\?\.DB\?\.id !== productionDbId/);
  assert.match(script, /afterPreview\.env_vars\?\.PREVIEW_DB_ISOLATED\?\.value !== "true"/);
});

test("Feature-branch validation smoke-tests the configured Step 140 Preview hostname", async () => {
  const workflow = await read("../.github/workflows/website-studio-validation.yml");
  assert.match(workflow, /PREVIEW_BASE_URL: https:\/\/ws-micro-140-account-session\.ai-creation-universe\.pages\.dev/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/ws-micro-140-account-session-recovery'/);
  assert.match(workflow, /run: node scripts\/preview-smoke\.mjs/);
});
