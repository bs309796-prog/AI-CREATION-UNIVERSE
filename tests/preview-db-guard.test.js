import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { previewDatabaseIsolated } from "../functions/api/_contact.js";

test("production Pages hostname may use its configured D1 binding", () => {
  const request = new Request("https://ai-creation-universe.pages.dev/api/cloud-project");
  assert.equal(previewDatabaseIsolated(request, {}), true);
});

test("hash and branch Preview hostnames require explicit isolated D1 opt-in", () => {
  for (const hostname of [
    "9bc3c8bb.ai-creation-universe.pages.dev",
    "website-studio-generation-qu.ai-creation-universe.pages.dev"
  ]) {
    const request = new Request(`https://${hostname}/api/cloud-project`);
    assert.equal(previewDatabaseIsolated(request, {}), false);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), true);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "false" }), false);
  }
});

test("custom domains remain available while local development requires explicit D1 isolation", () => {
  assert.equal(previewDatabaseIsolated(new Request("https://studio.example.com/api"), {}), true);
  const localRequest = new Request("http://localhost:5173/api");
  assert.equal(previewDatabaseIsolated(localRequest, {}), false);
  assert.equal(previewDatabaseIsolated(localRequest, { PREVIEW_DB_ISOLATED: "true" }), true);
});

test("Wrangler Pages config keeps Production on acu-main-db and isolates Preview on its dedicated D1", async () => {
  const config = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.deepEqual(config.d1_databases, [{
    binding: "DB",
    database_name: "acu-main-db",
    database_id: "7748e174-b1ff-4d00-ae99-33155bd2dafb",
    migrations_dir: "migrations"
  }]);
  assert.deepEqual(config.env?.preview?.d1_databases, [{
    binding: "DB",
    database_name: "acu-website-studio-preview-db",
    database_id: "d353b7b8-01b4-4cd4-a779-7a5eefdc2729"
  }]);
  assert.equal(config.env.preview.vars.PREVIEW_DB_ISOLATED, "true");
  assert.deepEqual(config.env.preview.ai, { binding: "AI" });
  assert.notEqual(
    config.d1_databases[0].database_id,
    config.env.preview.d1_databases[0].database_id
  );
});
