import test from "node:test";
import assert from "node:assert/strict";
import { scheduled } from "../workers/published-sites/index.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const RELEASE_ID = "223e4567-e89b-42d3-a456-426614174000";

function makeEnv({ candidates = [], existingLock = null, lockChanges = 1, deleteError = false, batchError = false } = {}) {
  const calls = [];
  const deleted = [];
  const DB = {
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { return { ...statement, values }; },
        async run() {
          calls.push({ type: "run", sql, values: this.values });
          if (sql.includes("INSERT OR IGNORE INTO website_site_release_cleanup")) {
            return { meta: { changes: lockChanges } };
          }
          if (sql.includes("UPDATE website_site_release_cleanup")) {
            return { meta: { changes: 0 } };
          }
          return { meta: { changes: 1 } };
        },
        async first() {
          calls.push({ type: "first", sql, values: this.values });
          if (/SELECT\\s+locked_at\\s+FROM\\s+website_site_release_cleanup/i.test(sql)) return existingLock;
          return null;
        },
        async all() {
          calls.push({ type: "all", sql, values: this.values });
          return { results: candidates };
        }
      };
      return statement;
    },
    async batch(statements) {
      calls.push({ type: "batch", statements });
      if (batchError) throw new Error("D1 finalization failed");
      return [];
    }
  };
  const SITE_ASSETS = {
    async delete(keys) {
      deleted.push(...keys);
      if (deleteError) throw new Error("R2 delete failed");
    }
  };
  return { env: { DB, SITE_ASSETS }, calls, deleted };
}

const archivedCandidate = {
  project_id: PROJECT_ID,
  release_id: RELEASE_ID,
  status: "archived",
  manifest_json: JSON.stringify([{ path: "index.html" }, { path: "assets/app.css" }])
};

test("scheduled cleanup locks an expired archived release before deleting only its tenant-scoped R2 objects", async () => {
  const { env, calls, deleted } = makeEnv({ candidates: [archivedCandidate] });
  const result = await scheduled({}, env);
  const lock = calls.find(call => call.type === "run" && call.sql.includes("INSERT OR IGNORE INTO website_site_release_cleanup"));
  assert.ok(lock);
  assert.deepEqual(lock.values.slice(0, 2), [PROJECT_ID, RELEASE_ID]);
  assert.deepEqual(deleted, [
    `sites/${PROJECT_ID}/releases/${RELEASE_ID}/index.html`,
    `sites/${PROJECT_ID}/releases/${RELEASE_ID}/assets/app.css`
  ]);
  const finalBatch = calls.find(call => call.type === "batch");
  assert.ok(finalBatch);
  assert.match(finalBatch.statements[0].sql, /NOT EXISTS\s*\(\s*SELECT 1 FROM website_site_settings/);
  assert.equal(result.releasesDeleted, 1);
});

test("scheduled cleanup does not delete R2 objects when another worker already owns the cleanup lock", async () => {
  const { env, calls, deleted } = makeEnv({
    candidates: [archivedCandidate],
    existingLock: { locked_at: "2026-12-16T00:00:00.000Z" },
    lockChanges: 0
  });
  const result = await scheduled({}, env);
  assert.deepEqual(deleted, []);
  assert.equal(calls.some(call => call.type === "batch"), false);
  assert.equal(result.releasesDeleted, 0);
});

test("scheduled cleanup keeps the lock when R2 deletion fails so rollback cannot restore a partially deleted release", async () => {
  const { env, calls, deleted } = makeEnv({ candidates: [archivedCandidate], deleteError: true });
  const result = await scheduled({}, env);
  assert.equal(deleted.length, 2);
  assert.equal(calls.some(call => call.type === "batch"), false);
  assert.equal(calls.some(call => call.type === "run" && call.sql.includes("DELETE FROM website_site_release_cleanup")), false);
  assert.equal(result.releasesDeleted, 0);
});

test("scheduled cleanup rejects an unsafe release manifest before touching R2 and releases its lock", async () => {
  const unsafe = {
    ...archivedCandidate,
    manifest_json: JSON.stringify([{ path: "../outside.txt" }])
  };
  const { env, calls, deleted } = makeEnv({ candidates: [unsafe] });
  const result = await scheduled({}, env);
  assert.deepEqual(deleted, []);
  assert.equal(calls.some(call => call.type === "run" && call.sql.includes("DELETE FROM website_site_release_cleanup")), true);
  assert.equal(result.releasesDeleted, 0);
});
