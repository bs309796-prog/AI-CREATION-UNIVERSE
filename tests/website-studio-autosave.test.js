import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CURRENT_WEBSITE_STORAGE_KEY,
  restoreCurrentWebsite,
  persistCurrentWebsite,
  attachCurrentWebsiteFlush,
  appendLocalVersionSnapshot
} from "../src/studio/website-autosave.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
}

test("device recovery restores and normalizes the last autosaved website", () => {
  const website = { id: "stable-project", title: "Recovered" };
  const storage = createStorage({ [CURRENT_WEBSITE_STORAGE_KEY]: JSON.stringify(website) });
  const fallback = () => ({ id: "new-project" });
  const restored = restoreCurrentWebsite(storage, value => ({ ...value, normalized: true }), fallback);
  assert.deepEqual(restored, { ...website, normalized: true });
});

test("device recovery uses a fresh starter project and reports corrupt saved JSON", () => {
  const storage = createStorage({ [CURRENT_WEBSITE_STORAGE_KEY]: "{broken-json" });
  const errors = [];
  const fallback = { id: "starter-project" };
  const restored = restoreCurrentWebsite(storage, value => value, () => fallback, error => errors.push(error));
  assert.equal(restored, fallback);
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof SyntaxError);
});

test("device recovery survives unavailable storage and a failing normalizer", () => {
  const fallback = { id: "safe-fallback" };
  assert.equal(restoreCurrentWebsite(() => { throw new Error("storage denied"); }, value => value, () => fallback), fallback);
  assert.equal(restoreCurrentWebsite(createStorage({ [CURRENT_WEBSITE_STORAGE_KEY]: "{}" }), () => { throw new Error("invalid project"); }, () => fallback), fallback);
});

test("autosave strips Owner Key while preserving project content and reports storage failures", () => {
  const storage = createStorage();
  const website = { id: "stable-project", ownerKey: "private-local-key", pages: [{ title: "Home" }] };
  assert.equal(persistCurrentWebsite(storage, website), true);
  const stored = JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY));
  assert.equal(Object.hasOwn(stored, "ownerKey"), false);
  assert.equal(stored.id, website.id);
  assert.deepEqual(stored.pages, website.pages);
  assert.equal(website.ownerKey, "private-local-key");

  const errors = [];
  const blockedStorage = { setItem() { throw new Error("quota exceeded"); } };
  assert.equal(persistCurrentWebsite(blockedStorage, website, error => errors.push(error)), false);
  assert.equal(persistCurrentWebsite(storage, { invalid: 1n }, error => errors.push(error)), false);
  assert.equal(errors.length, 2);
});

test("pagehide and in-app unmount cleanup flush the latest project reference", () => {
  const storage = createStorage();
  const listeners = new Map();
  const target = {
    addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name, callback) { if (listeners.get(name) === callback) listeners.delete(name); }
  };
  let currentWebsite = { id: "project", revision: 1 };
  const cleanup = attachCurrentWebsiteFlush(target, () => currentWebsite, storage);
  assert.equal(typeof listeners.get("pagehide"), "function");

  currentWebsite = { id: "project", revision: 2 };
  listeners.get("pagehide")();
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), "ownerKey"), false);
  assert.equal(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)).revision, currentWebsite.revision);

  currentWebsite = { id: "project", revision: 3 };
  assert.equal(cleanup(), true);
  assert.equal(listeners.has("pagehide"), false);
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), currentWebsite);
});

test("autosave recovery and exit-flush helpers are wired into the active editor", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /restoreCurrentWebsite\(\s*\(\) => window\.localStorage/);
  assert.match(source, /persistCurrentWebsite\(\s*\(\) => window\.localStorage,\s*website/);
  assert.match(source, /attachCurrentWebsiteFlush\(\s*window,\s*\(\) => currentWebsiteRef\.current/);
  assert.match(source, /}, 250\)/);
});


test("local project rename copies history before committing and reports cleanup failure", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const renameSavedProject =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  const historyRead = handler.indexOf("const oldHistory = localStorage.getItem(oldHistoryKey)");
  const historyCopy = handler.indexOf("localStorage.setItem(newHistoryKey, JSON.stringify(stripVersionHistoryCredentials(parsedHistory)))");
  const projectCommit = handler.indexOf('localStorage.setItem("acu-website-projects", JSON.stringify(stripSavedProjectCredentials(saved)))');
  const oldHistoryDelete = handler.indexOf("localStorage.removeItem(oldHistoryKey)");
  assert.ok(historyRead >= 0 && historyCopy > historyRead);
  assert.ok(projectCommit > historyCopy, "project rename must commit only after history copy succeeds");
  assert.ok(oldHistoryDelete > projectCommit, "old history is deleted only after project rename commits");
  assert.match(handler, /historyCleanupWarning = " The old history copy could not be cleared from device storage\."/);
  assert.match(handler, /setMessage\("Local project renamed\." \+ historyCleanupWarning\)/);
});


test("local project delete treats history cleanup failure as a non-fatal partial cleanup", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const deleteSavedProject =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  const projectCommit = handler.indexOf('localStorage.setItem("acu-website-projects", JSON.stringify(stripSavedProjectCredentials(saved)))');
  const historyDelete = handler.indexOf("localStorage.removeItem(`acu-website-history-${slugify(name)}`)");
  assert.ok(projectCommit >= 0 && historyDelete > projectCommit, "saved-project deletion commits before history cleanup");
  assert.match(handler, /historyCleanupWarning = " Its old local version history could not be cleared from device storage\."/);
  assert.match(handler, /setMessage\("Local saved copy deleted\. Cloud copy and published website are unchanged\." \+ historyCleanupWarning\)/);
});


test("version history restore isolates malformed entries and preserves the active editor", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const restoreHistoryVersion =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  const normalize = handler.indexOf('const restored = normalizeWebsite({ ...entry.project, ownerKey: "" }, { projectId: entry.project.projectId, ownerKey: "" })');
  const commit = handler.indexOf("replaceWebsiteAndResetHistory(restored)");
  const recovery = handler.indexOf("Could not restore this version. Its local history entry may be damaged; the current editor content was not replaced.");
  assert.ok(normalize >= 0 && commit > normalize, "history entry must normalize before editor replacement");
  assert.ok(handler.indexOf("try {") < normalize && handler.indexOf("} catch {") > commit);
  assert.ok(recovery > commit, "restore failures must show a non-destructive recovery message");
  assert.match(handler, /outcome: "error", reasonCode: "validation"/);
});


test("local version history filters malformed entries and caps displayed history", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const loadVersionHistory =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  assert.match(handler, /Number\.isSafeInteger\(entry\.version\) && entry\.version > 0/);
  assert.match(handler, /entry\.project && typeof entry\.project === "object" && !Array\.isArray\(entry\.project\)/);
  assert.match(handler, /stripVersionHistoryCredentials\(validHistory\)\.slice\(-5\)\.reverse\(\)/);
  assert.match(handler, /Some damaged local version-history entries were skipped\. Your current project was not changed\./);
});


test("local version snapshots recover malformed tails and allocate the next safe version", () => {
  const first = { version: 1, savedAt: "2026-12-01T00:00:00.000Z", project: { id: "one" } };
  const second = { version: 2, savedAt: "2026-12-02T00:00:00.000Z", project: { id: "two" } };
  const result = appendLocalVersionSnapshot([
    first,
    null,
    { version: "3", project: { id: "bad-version" } },
    { version: 3, project: [] },
    second,
    { ...second, project: { id: "latest-duplicate" } }
  ], { id: "current" }, "2026-12-12T00:00:00.000Z");

  assert.deepEqual(result.history.map(entry => entry.version), [1, 2, 3]);
  assert.deepEqual(result.history[1].project, { id: "latest-duplicate" });
  assert.deepEqual(result.history[2], {
    version: 3,
    savedAt: "2026-12-12T00:00:00.000Z",
    project: { id: "current" }
  });
  assert.equal(result.skippedCount, 4);
});

test("local version snapshots retain only the latest five and reject unsafe version overflow", () => {
  const history = Array.from({ length: 7 }, (_, index) => ({
    version: index + 1,
    project: { id: String(index + 1) }
  }));
  const result = appendLocalVersionSnapshot(history, { id: "new" }, "2026-12-12T00:00:00.000Z");
  assert.deepEqual(result.history.map(entry => entry.version), [4, 5, 6, 7, 8]);
  assert.throws(() => appendLocalVersionSnapshot([
    { version: Number.MAX_SAFE_INTEGER, project: { id: "last" } }
  ], { id: "new" }), /safe version limit/);
});

test("local version snapshot append rejects an invalid project without mutating source history", () => {
  const history = [{ version: 1, project: { id: "safe" } }];
  assert.throws(() => appendLocalVersionSnapshot(history, []), /valid project snapshot/);
  assert.equal(history.length, 1);
  assert.equal(history[0].version, 1);
});

test("local project save, duplicate, delete and load use credential-free storage projections", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /value: stripOwnerCredential\(website\)/);
  assert.match(source, /JSON\.stringify\(stripSavedProjectCredentials\(saved\)\)/);
  assert.match(source, /value: stripOwnerCredential\(duplicate\)/);
  assert.match(source, /normalizeWebsite\(\{ \.\.\.saved\[choice\], ownerKey: "" \}, \{ projectId: saved\[choice\]\.projectId, ownerKey: "" \}\)/);
  assert.match(source, /normalizeWebsite\(\{ \.\.\.entry\.project, ownerKey: "" \}, \{ projectId: entry\.project\.projectId, ownerKey: "" \}\)/);
});

test("local version history snapshots strip Owner Key and preserve original project", () => {
  const project = { projectId: "11111111-1111-4111-8111-111111111111", ownerKey: "A".repeat(48), content: "safe" };
  const result = appendLocalVersionSnapshot([], project, "2026-12-17T00:00:00.000Z");
  assert.equal(Object.hasOwn(result.history[0].project, "ownerKey"), false);
  assert.equal(result.history[0].project.content, "safe");
  assert.equal(project.ownerKey, "A".repeat(48));
});

test("legacy history rename and display paths strip credentials before retaining snapshots", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /JSON\.stringify\(stripVersionHistoryCredentials\(parsedHistory\)\)/);
  assert.match(source, /setVersionHistory\(stripVersionHistoryCredentials\(validHistory\)\.slice\(-5\)\.reverse\(\)\)/);
});

test("local duplicate receives a session-vault credential and becomes the active recoverable project", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const duplicateSavedProject =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  assert.match(source, /getOwnerCredential, hasOwnerCredential, setOwnerCredential/);
  assert.match(handler, /setOwnerCredential\\(duplicateProjectId, duplicateOwnerKey\\)/);
  assert.match(handler, /replaceWebsiteAndResetHistory\\(duplicate\\)/);
  assert.match(handler, /setOwnerKeyVisible\\(true\\)/);
  assert.match(handler, /download a private JSON backup before ending this browser session/i);
  assert.match(handler, /stripOwnerCredential\\(duplicate\\)/);
});
