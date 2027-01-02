import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Wrangler keeps Production and Preview on distinct named D1 databases", async () => {
  const config = JSON.parse(await read("../wrangler.jsonc"));
  const production = config.d1_databases.find(item => item.binding === "DB");
  const preview = config.env?.preview?.d1_databases?.find(item => item.binding === "DB");
  assert.ok(production?.database_id);
  assert.ok(preview?.database_id);
  assert.equal(production.database_name, "acu-main-db");
  assert.equal(preview.database_name, "acu-website-studio-preview-db");
  assert.notEqual(production.database_id, preview.database_id);
  assert.equal(production.migrations_dir, "migrations");
  assert.equal(config.env.preview.vars.PREVIEW_DB_ISOLATED, "true");
});

test("Preview D1 provisioning verifies different database identity before applying migrations", async () => {
  const script = await read("../scripts/provision-preview-d1.mjs");
  assert.match(script, /productionDatabaseId\s*=\s*productionBinding\.database_id/);
  assert.match(script, /previewDatabase\.uuid\s*===\s*productionDatabaseId/);
  assert.match(script, /Refusing to apply migrations/);
  assert.match(script, /d1",\s*"migrations",\s*"apply",\s*DATABASE_NAME,\s*"--remote",\s*"--config",\s*tempConfig/);
  assert.match(script, /database_id:\s*previewDatabase\.uuid,\s*migrations_dir:\s*"migrations"/);
  assert.match(script, /productionPageDb\s*===\s*previewDatabase\.uuid/);
  assert.match(script, /productionBindingAfter\s*!==\s*productionDatabaseId/);
  assert.match(script, /deployment_configs:\s*\{\s*preview:/);
  assert.doesNotMatch(script, /d1",\s*"migrations",\s*"apply",\s*"acu-main-db"/);
});

test("Preview provisioning workflow is isolated to its approved branch and requires credentials", async () => {
  const workflow = await read("../.github/workflows/website-studio-build.yml");
  const jobStart = workflow.indexOf("  provision-preview-d1:");
  const jobEnd = workflow.indexOf("  provision-preview-shared-hosting-d1:", jobStart);
  assert.ok(jobStart >= 0 && jobEnd > jobStart);
  const job = workflow.slice(jobStart, jobEnd);
  assert.match(job, /github\.ref == 'refs\/heads\/website-studio-completion'/);
  assert.match(job, /CLOUDFLARE_API_TOKEN/);
  assert.match(job, /CLOUDFLARE_ACCOUNT_ID/);
  assert.match(job, /steps\.credentials\.outputs\.ready == 'true'/);
  assert.match(job, /node scripts\/provision-preview-d1\.mjs/);
  assert.doesNotMatch(job, /wrangler d1 migrations apply acu-main-db/);
});

test("migration files have unique, ordered version prefixes", async () => {
  const files = (await readdir(new URL("../migrations/", import.meta.url)))
    .filter(name => /^\d+_[a-z0-9_]+\.sql$/i.test(name))
    .sort();
  assert.ok(files.length > 0);
  const versions = files.map(name => Number(name.match(/^(\d+)_/)[1]));
  assert.equal(new Set(versions).size, versions.length);
  assert.deepEqual(versions, [...versions].sort((a, b) => a - b));
});
