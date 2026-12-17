import test from "node:test";
import assert from "node:assert/strict";
import {
  migrateOwnerStorageTransaction,
  recoverOwnerStorageMigration,
  OWNER_STORAGE_MIGRATION_JOURNAL_KEY
} from "../src/studio/owner-storage-migration.js";

function memoryStorage(seed = {}, hooks = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) {
      if (hooks.getItem) return hooks.getItem(key, data);
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      if (hooks.setItem) hooks.setItem(key, value, data);
      data.set(key, String(value));
    },
    removeItem(key) {
      if (hooks.removeItem) hooks.removeItem(key, data);
      data.delete(key);
    },
    snapshot: () => Object.fromEntries(data)
  };
}

const stripKey = raw => {
  const value = JSON.parse(raw);
  delete value.ownerKey;
  return JSON.stringify(value);
};

test("commits all sanitized values and removes the temporary journal", () => {
  const storage = memoryStorage({
    current: JSON.stringify({ projectId: "p1", ownerKey: "secret", name: "A" }),
    projects: JSON.stringify({ A: { projectId: "p1", ownerKey: "secret" } })
  });
  const result = migrateOwnerStorageTransaction({
    storage,
    entries: [{ key: "current", transform: stripKey }, { key: "projects", transform: raw => {
      const data = JSON.parse(raw);
      for (const project of Object.values(data)) delete project.ownerKey;
      return JSON.stringify(data);
    } }]
  });
  assert.equal(result.migrated, true);
  assert.equal(result.changedKeys, 2);
  assert.equal(JSON.parse(storage.getItem("current")).ownerKey, undefined);
  assert.equal(JSON.parse(storage.getItem("projects")).A.ownerKey, undefined);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});

test("does not change source values when a transform rejects corrupt JSON", () => {
  const original = "{broken";
  const storage = memoryStorage({ current: original });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage, entries: [{ key: "current", transform: stripKey }]
  }));
  assert.equal(storage.getItem("current"), original);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});

test("journal quota failure occurs before any source write", () => {
  const original = JSON.stringify({ ownerKey: "secret" });
  const storage = memoryStorage({ current: original }, {
    setItem(key, value, data) {
      if (key === OWNER_STORAGE_MIGRATION_JOURNAL_KEY) throw new Error("QuotaExceededError");
    }
  });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage, entries: [{ key: "current", transform: stripKey }]
  }), /QuotaExceededError/);
  assert.equal(storage.getItem("current"), original);
});

test("a failed target write rolls back every source value", () => {
  const originalA = JSON.stringify({ ownerKey: "secret-a" });
  const originalB = JSON.stringify({ ownerKey: "secret-b" });
  let failed = false;
  const storage = memoryStorage({ a: originalA, b: originalB }, {
    setItem(key, value, data) {
      if (key === "b" && !failed && value !== originalB) {
        failed = true;
        throw new Error("simulated storage failure");
      }
    }
  });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage, entries: [{ key: "a", transform: stripKey }, { key: "b", transform: stripKey }]
  }), /simulated storage failure/);
  assert.equal(storage.getItem("a"), originalA);
  assert.equal(storage.getItem("b"), originalB);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});

test("recovers an interrupted transaction by restoring original values", () => {
  const original = JSON.stringify({ ownerKey: "legacy-secret" });
  const replacement = JSON.stringify({});
  const journal = JSON.stringify({
    version: 1,
    entries: [{ key: "current", original, replacement }]
  });
  const storage = memoryStorage({ current: replacement, [OWNER_STORAGE_MIGRATION_JOURNAL_KEY]: journal });
  assert.deepEqual(recoverOwnerStorageMigration(storage), { recovered: true, restoredKeys: 1 });
  assert.equal(storage.getItem("current"), original);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});

test("rejects duplicate keys before writing a journal", () => {
  const original = JSON.stringify({ ownerKey: "secret" });
  const storage = memoryStorage({ current: original });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage,
    entries: [
      { key: "current", transform: stripKey },
      { key: "current", transform: stripKey }
    ]
  }), /unique keys/);
  assert.equal(storage.getItem("current"), original);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});

test("refuses a corrupt recovery journal without changing source values", () => {
  const original = JSON.stringify({ ownerKey: "secret" });
  const storage = memoryStorage({
    current: original,
    [OWNER_STORAGE_MIGRATION_JOURNAL_KEY]: "{bad"
  });
  assert.throws(() => recoverOwnerStorageMigration(storage), /journal is corrupt/);
  assert.equal(storage.getItem("current"), original);
});


test("recovery restores every key after a crash between sequential replacements", () => {
  const originalA = JSON.stringify({ projectId: "a", ownerKey: "secret-a", title: "A" });
  const originalB = JSON.stringify({ projectId: "b", ownerKey: "secret-b", title: "B" });
  const journal = JSON.stringify({
    version: 1,
    entries: [
      { key: "a", original: originalA, replacement: JSON.stringify({ projectId: "a", title: "A" }) },
      { key: "b", original: originalB, replacement: JSON.stringify({ projectId: "b", title: "B" }) }
    ]
  });
  const storage = memoryStorage({
    a: JSON.stringify({ projectId: "a", title: "A" }),
    b: originalB,
    [OWNER_STORAGE_MIGRATION_JOURNAL_KEY]: journal
  });
  const result = recoverOwnerStorageMigration(storage);
  assert.deepEqual(result, { recovered: true, restoredKeys: 2 });
  assert.equal(storage.getItem("a"), originalA);
  assert.equal(storage.getItem("b"), originalB);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});

test("a transform failure on a later key leaves every source untouched", () => {
  const originalA = JSON.stringify({ projectId: "a", ownerKey: "secret-a" });
  const originalB = "{malformed";
  const storage = memoryStorage({ a: originalA, b: originalB });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage,
    entries: [
      { key: "a", transform: stripKey },
      { key: "b", transform: stripKey }
    ]
  }));
  assert.equal(storage.getItem("a"), originalA);
  assert.equal(storage.getItem("b"), originalB);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), null);
});


test("journal read-back mismatch blocks all source writes", () => {
  const original = JSON.stringify({ ownerKey: "secret" });
  const storage = memoryStorage({ current: original }, {
    getItem(key, data) {
      if (key === OWNER_STORAGE_MIGRATION_JOURNAL_KEY && data.has(key)) return "{mismatched-journal";
      return data.has(key) ? data.get(key) : null;
    }
  });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage, entries: [{ key: "current", transform: stripKey }]
  }), /journal could not be verified/);
  assert.equal(storage.snapshot().current, original);
});

test("failed rollback retains its journal for a later recovery attempt", () => {
  const originalA = JSON.stringify({ ownerKey: "secret-a" });
  const originalB = JSON.stringify({ ownerKey: "secret-b" });
  let failTarget = false;
  let failRollback = false;
  const storage = memoryStorage({ a: originalA, b: originalB }, {
    setItem(key, value, data) {
      if (key === "b" && value !== originalB && failTarget) throw new Error("target write failed");
      if (key === "a" && value === originalA && failRollback) throw new Error("rollback write failed");
      data.set(key, String(value));
    }
  });
  failTarget = true;
  failRollback = true;
  assert.throws(() => migrateOwnerStorageTransaction({
    storage, entries: [{ key: "a", transform: stripKey }, { key: "b", transform: stripKey }]
  }), /target write failed/);
  assert.notEqual(storage.snapshot()[OWNER_STORAGE_MIGRATION_JOURNAL_KEY], undefined);
  failTarget = false;
  failRollback = false;
  assert.deepEqual(recoverOwnerStorageMigration(storage), { recovered: true, restoredKeys: 2 });
  assert.equal(storage.getItem("a"), originalA);
  assert.equal(storage.getItem("b"), originalB);
});

test("journal cleanup failure retains rollback data and next recovery restores originals", () => {
  const original = JSON.stringify({ ownerKey: "secret" });
  let failCleanup = true;
  const storage = memoryStorage({ current: original }, {
    removeItem(key, data) {
      if (key === OWNER_STORAGE_MIGRATION_JOURNAL_KEY && failCleanup) throw new Error("cleanup blocked");
      data.delete(key);
    }
  });
  assert.throws(() => migrateOwnerStorageTransaction({
    storage, entries: [{ key: "current", transform: stripKey }]
  }), /cleanup blocked/);
  assert.notEqual(storage.snapshot()[OWNER_STORAGE_MIGRATION_JOURNAL_KEY], undefined);
  failCleanup = false;
  assert.deepEqual(recoverOwnerStorageMigration(storage), { recovered: true, restoredKeys: 1 });
  assert.equal(storage.getItem("current"), original);
});


test("refuses duplicate journal keys before restoring any source", () => {
  const original = JSON.stringify({ ownerKey: "secret" });
  const journal = JSON.stringify({
    version: 1,
    entries: [
      { key: "current", original, replacement: "{}" },
      { key: "current", original: "{}", replacement: original }
    ]
  });
  const storage = memoryStorage({
    current: "{}",
    [OWNER_STORAGE_MIGRATION_JOURNAL_KEY]: journal
  });
  assert.throws(() => recoverOwnerStorageMigration(storage), /journal is invalid/);
  assert.equal(storage.getItem("current"), "{}");
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), journal);
});

test("refuses an empty journal without clearing it", () => {
  const journal = JSON.stringify({ version: 1, entries: [] });
  const storage = memoryStorage({ [OWNER_STORAGE_MIGRATION_JOURNAL_KEY]: journal });
  assert.throws(() => recoverOwnerStorageMigration(storage), /journal is invalid/);
  assert.equal(storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY), journal);
});
