import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { scheduled } from "../workers/published-sites/index.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";

function makeEnv({
  candidates = [],
  existingLock = null,
  lockChanges = 1,
  deleteError = false,
  batchError = false,
  contactChanges = 3,
  withAssets = true
} = {}) {
  const calls = [];
  const deletedKeys = [];
  const makeStatement = (sql, values = []) => ({
    values,
    async first() {
      calls.push({ type: "first", sql, values });
      if (sql.includes("SELECT locked_at FROM website_site_release_cleanup")) return existingLock;
      return null;
    },
    async all() {
      calls.push({ type: "all", sql, values });
      if (sql.includes("SELECT r.project_id, r.release_id")) return { results: candidates };
      return { results: [] };
    },
    async run() {
      calls.push({ type: "run", sql, values });
      if (sql.includes("DELETE FROM website_contact_messages")) return { meta: { changes: contactChanges } };
      if (sql.includes("INSERT OR IGNORE INTO website_site_release_cleanup") ||
          /UPDATE\s+website_site_release_cleanup\s+SET locked_at/.test(sql)) {
        return { meta: { changes: lockChanges } };
      }
      return { meta: { changes: 1 } };
    }
  });
  const DB = {
    prepare(sql) {
      return {
        ...makeStatement(sql),
        bind(...values) { return makeStatement(sql, values); }
      };
    },
    async batch(statements) {
      calls.push({ type: "batch", statements });
      if (batchError) throw new Error("Injected D1 finalization failure");
      return [];
    }
  };
  const SITE_ASSETS = withAssets ? {
    async delete(keys) {
      if (deleteError) throw new Error("Injected R2 deletion failure");
      deletedKeys.push(...keys);
    }
  } : undefined;
  return { env: { DB, ...(SITE_ASSETS ? { SITE_ASSETS } : {}) }, calls, deletedKeys };
}

const release = (releaseId, status, manifest) => ({
  project_id: PROJECT,
  release_id: releaseId,
  status,
  manifest_json: JSON.stringify(manifest)
});

test("daily retention scheduler deletes only validated archived and stale failed release assets", async () => {
  const { env, calls, deletedKeys } = makeEnv({
    candidates: [
      release("archived-1", "archived", [{ path: "index.html" }, { path: "assets/site.css" }]),
      release("failed-1", "failed", [{ path: "index.html" }])
    ]
  });
  const result = await scheduled({}, env);
  assert.deepEqual(result, { contactMessagesDeleted: 3, releasesDeleted: 2 });
  assert.deepEqual(deletedKeys, [
    "sites/" + PROJECT + "/releases/archived-1/index.html",
    "sites/" + PROJECT + "/releases/archived-1/assets/site.css",
    "sites/" + PROJECT + "/releases/failed-1/index.html"
  ]);
  const candidateQuery = calls.find(call => call.type === "all").sql;
  assert.match(candidateQuery, /archived_at < strftime\([\s\S]*'-30 days'/);
  assert.match(candidateQuery, /created_at < strftime\([\s\S]*'-1 day'/);
  assert.match(candidateQuery, /NOT EXISTS \(\s*SELECT 1 FROM website_site_settings/);
  assert.equal(calls.filter(call => call.type === "batch").length, 2);
});

test("retention scheduler performs contact cleanup only when private R2 storage is absent", async () => {
  const { env, calls } = makeEnv({ withAssets: false, contactChanges: 2 });
  const result = await scheduled({}, env);
  assert.deepEqual(result, { contactMessagesDeleted: 2, releasesDeleted: 0 });
  assert.equal(calls.some(call => call.type === "all"), false);
});

test("retention scheduler releases its lock and preserves assets for empty or incomplete manifests", async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    for (const manifest of [[], [{ path: "assets/site.css" }], [{ path: "../private.txt" }]]) {
      const { env, calls, deletedKeys } = makeEnv({
        candidates: [release("invalid-manifest", "archived", manifest)]
      });
      const result = await scheduled({}, env);
      assert.deepEqual(result, { contactMessagesDeleted: 3, releasesDeleted: 0 });
      assert.deepEqual(deletedKeys, []);
      assert.equal(calls.some(call => call.type === "run" && /^\s*DELETE\s+FROM website_site_release_cleanup/.test(call.sql)), true);
      assert.equal(calls.some(call => call.type === "batch"), false);
    }
  } finally {
    console.error = originalError;
  }
});

test("retention scheduler renews stale cleanup locks before resuming an interrupted release", async () => {
  const { env, calls, deletedKeys } = makeEnv({
    existingLock: { locked_at: "2020-01-01T00:00:00.000Z" },
    candidates: [release("stale-lock", "archived", [{ path: "index.html" }])]
  });
  const result = await scheduled({}, env);
  assert.equal(result.releasesDeleted, 1);
  assert.deepEqual(deletedKeys, ["sites/" + PROJECT + "/releases/stale-lock/index.html"]);
  const renewal = calls.find(call => call.type === "run" && /UPDATE\s+website_site_release_cleanup\s+SET locked_at/.test(call.sql));
  assert.ok(renewal);
  assert.match(renewal.sql, /locked_at < \?/);
});

test("retention scheduler keeps the cleanup lock when R2 deletion fails so the next run can retry", async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const { env, calls, deletedKeys } = makeEnv({
      deleteError: true,
      candidates: [release("retry-release", "archived", [{ path: "index.html" }])]
    });
    const result = await scheduled({}, env);
    assert.equal(result.releasesDeleted, 0);
    assert.deepEqual(deletedKeys, []);
    assert.equal(calls.some(call => call.type === "batch"), false);
    assert.equal(calls.some(call => call.type === "run" && call.sql.startsWith("DELETE FROM website_site_release_cleanup")), false);
  } finally {
    console.error = originalError;
  }
});

test("Preview published-sites Worker schedules the retention engine daily at 03:17 UTC", async () => {
  const config = await readFile(new URL("../workers/published-sites/wrangler.preview.example.jsonc", import.meta.url), "utf8");
  assert.match(config, /"crons":\s*\[\s*"17 3 \* \* \*"\s*\]/);
});


test("retention cleanup logs a fixed diagnostic and never exposes private storage errors", async () => {
  const originalError = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args.join(" "));
  try {
    const { env } = makeEnv({
      deleteError: true,
      candidates: [release("private-error-release", "archived", [{ path: "index.html" }])]
    });
    // Replace the fixture's generic failure with a provider-style error containing a sentinel.
    env.SITE_ASSETS.delete = async () => {
      throw new Error("PRIVATE_BUCKET_ACCOUNT_TOKEN_AND_CUSTOMER_PATH");
    };
    const result = await scheduled({}, env);
    assert.equal(result.releasesDeleted, 0);
    assert.deepEqual(logged, ["SHARED_RELEASE_RETENTION_ERROR: cleanup failed"]);
    assert.doesNotMatch(logged.join(" "), /PRIVATE_BUCKET_ACCOUNT_TOKEN_AND_CUSTOMER_PATH/);
  } finally {
    console.error = originalError;
  }
});
