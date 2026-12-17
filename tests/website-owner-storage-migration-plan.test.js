import test from "node:test";
import assert from "node:assert/strict";
import {
  createWebsiteOwnerStorageMigrationEntries,
  CURRENT_WEBSITE_STORAGE_KEY,
  SAVED_WEBSITE_PROJECTS_KEY,
  CLOUD_PROJECT_INDEX_KEY,
  LOCAL_VERSION_HISTORY_PREFIX
} from "../src/studio/website-owner-storage-migration-plan.js";
import { migrateOwnerStorageTransaction } from "../src/studio/owner-storage-migration.js";

function storageWith(seed) {
  const values = new Map(Object.entries(seed));
  return {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    snapshot() { return Object.fromEntries(values); }
  };
}

test("discovers only the four approved Website Studio storage families", () => {
  const storage = storageWith({
    [CURRENT_WEBSITE_STORAGE_KEY]: JSON.stringify({ projectId: "current", ownerKey: "secret" }),
    [SAVED_WEBSITE_PROJECTS_KEY]: JSON.stringify({ Home: { projectId: "saved", ownerKey: "secret" } }),
    [CLOUD_PROJECT_INDEX_KEY]: JSON.stringify([{ projectId: "cloud", ownerKey: "secret" }]),
    [LOCAL_VERSION_HISTORY_PREFIX + "home"]: JSON.stringify([
      { version: 1, project: { projectId: "history", ownerKey: "secret" } }
    ]),
    "unrelated-user-preference": JSON.stringify({ ownerKey: "not ours" })
  });
  const entries = createWebsiteOwnerStorageMigrationEntries(storage);
  assert.deepEqual(entries.map(entry => entry.key), [
    CURRENT_WEBSITE_STORAGE_KEY,
    SAVED_WEBSITE_PROJECTS_KEY,
    CLOUD_PROJECT_INDEX_KEY,
    LOCAL_VERSION_HISTORY_PREFIX + "home"
  ]);
});

test("known Website Studio records are sanitized without losing project content", () => {
  const storage = storageWith({
    [CURRENT_WEBSITE_STORAGE_KEY]: JSON.stringify({ projectId: "current", ownerKey: "secret", title: "Current" }),
    [SAVED_WEBSITE_PROJECTS_KEY]: JSON.stringify({ Saved: { projectId: "saved", ownerKey: "secret", title: "Saved" } }),
    [CLOUD_PROJECT_INDEX_KEY]: JSON.stringify([{ projectId: "cloud", ownerKey: "secret", name: "Cloud" }]),
    [LOCAL_VERSION_HISTORY_PREFIX + "saved"]: JSON.stringify([
      { version: 1, project: { projectId: "history", ownerKey: "secret", title: "Old" } }
    ])
  });
  const entries = createWebsiteOwnerStorageMigrationEntries(storage);
  const result = migrateOwnerStorageTransaction({ storage, entries });
  assert.equal(result.changedKeys, 4);
  assert.equal(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)).title, "Current");
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), "ownerKey"), false);
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(SAVED_WEBSITE_PROJECTS_KEY)).Saved, "ownerKey"), false);
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(CLOUD_PROJECT_INDEX_KEY))[0], "ownerKey"), false);
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(LOCAL_VERSION_HISTORY_PREFIX + "saved"))[0].project, "ownerKey"), false);
  assert.deepEqual(JSON.parse(storage.getItem("unrelated-user-preference") || "null"), null);
});

test("malformed saved projects abort planning before any key is modified", () => {
  const original = "{bad";
  const storage = storageWith({ [SAVED_WEBSITE_PROJECTS_KEY]: original });
  assert.throws(() => createWebsiteOwnerStorageMigrationEntries(storage)[0].transform(original), /malformed/);
  assert.equal(storage.getItem(SAVED_WEBSITE_PROJECTS_KEY), original);
});

test("duplicate IDs inside saved-project index require manual review", () => {
  const original = JSON.stringify({
    First: { projectId: "same-id", ownerKey: "one" },
    Second: { projectId: "same-id", ownerKey: "two" }
  });
  const storage = storageWith({ [SAVED_WEBSITE_PROJECTS_KEY]: original });
  const entry = createWebsiteOwnerStorageMigrationEntries(storage)[0];
  assert.throws(() => entry.transform(original), /duplicate project ID/);
  assert.equal(storage.getItem(SAVED_WEBSITE_PROJECTS_KEY), original);
});

test("malformed history entries abort rather than silently dropping user history", () => {
  const key = LOCAL_VERSION_HISTORY_PREFIX + "home";
  const original = JSON.stringify([{ version: 1, project: null }]);
  const storage = storageWith({ [key]: original });
  const entry = createWebsiteOwnerStorageMigrationEntries(storage)[0];
  assert.throws(() => entry.transform(original), /version history contains an invalid entry/);
  assert.equal(storage.getItem(key), original);
});

test("cloud index with duplicate project IDs is rejected without rewriting it", () => {
  const original = JSON.stringify([
    { projectId: "duplicate", name: "A", ownerKey: "a" },
    { projectId: "duplicate", name: "B", ownerKey: "b" }
  ]);
  const storage = storageWith({ [CLOUD_PROJECT_INDEX_KEY]: original });
  const entry = createWebsiteOwnerStorageMigrationEntries(storage)[0];
  assert.throws(() => entry.transform(original), /duplicate project ID/);
  assert.equal(storage.getItem(CLOUD_PROJECT_INDEX_KEY), original);
});

test("planner leaves unrelated localStorage records outside the migration", () => {
  const storage = storageWith({ "app-other-data": JSON.stringify({ value: "keep" }) });
  assert.deepEqual(createWebsiteOwnerStorageMigrationEntries(storage), []);
  assert.deepEqual(storage.snapshot(), { "app-other-data": JSON.stringify({ value: "keep" }) });
});


test("current project without a project ID is rejected before migration", () => {
  const original = JSON.stringify({ ownerKey: "secret", title: "Legacy" });
  const storage = storageWith({ [CURRENT_WEBSITE_STORAGE_KEY]: original });
  const entry = createWebsiteOwnerStorageMigrationEntries(storage)[0];
  assert.throws(() => entry.transform(original), /no valid project ID/);
  assert.equal(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY), original);
});

test("history entries that mix project identities are rejected without rewriting history", () => {
  const key = LOCAL_VERSION_HISTORY_PREFIX + "home";
  const original = JSON.stringify([
    { version: 1, project: { projectId: "project-a", ownerKey: "secret-a" } },
    { version: 2, project: { projectId: "project-b", ownerKey: "secret-b" } }
  ]);
  const storage = storageWith({ [key]: original });
  const entry = createWebsiteOwnerStorageMigrationEntries(storage)[0];
  assert.throws(() => entry.transform(original), /conflicting project IDs/);
  assert.equal(storage.getItem(key), original);
});
