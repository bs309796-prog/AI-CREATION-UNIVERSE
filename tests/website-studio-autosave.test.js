import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CURRENT_WEBSITE_STORAGE_KEY,
  restoreCurrentWebsite,
  persistCurrentWebsite,
  attachCurrentWebsiteFlush,
  flushCurrentWebsiteBeforeSwitch,
  scheduleCurrentWebsiteAutosave,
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

test("legacy autosave migrates Owner Key to session memory callback and removes it from storage", () => {
  const legacy = { projectId: "legacy-project", ownerKey: "legacy-private-key", name: "Legacy", pages: [{ id: "home", sections: [] }] };
  const storage = createStorage({ [CURRENT_WEBSITE_STORAGE_KEY]: JSON.stringify(legacy) });
  let migrated = null;
  const restored = restoreCurrentWebsite(storage, value => value, () => ({ projectId: "fallback" }), undefined,
    (projectId, ownerKey) => { migrated = { projectId, ownerKey }; });
  assert.deepEqual(migrated, { projectId: "legacy-project", ownerKey: "legacy-private-key" });
  assert.equal(restored.ownerKey, undefined);
  assert.equal(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)).ownerKey, undefined);
  assert.equal(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)).projectId, "legacy-project");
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

test("autosave strips the private Owner Key without mutating the active project", () => {
  const storage = createStorage();
  const website = { id: "stable-project", ownerKey: "private-local-key", pages: [{ title: "Home" }] };
  assert.equal(persistCurrentWebsite(storage, website), true);
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), { id: "stable-project", pages: [{ title: "Home" }] });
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
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), currentWebsite);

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
  assert.match(source, /scheduleCurrentWebsiteAutosave\([\s\S]*?\n    250\n  \), \[website\]\)/);
});


test("local project rename copies history before committing and reports cleanup failure", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const renameSavedProject =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  const historyRead = handler.indexOf("const oldHistoryRaw = localStorage.getItem(oldHistoryKey)");
  const historyCopy = handler.indexOf("localStorage.setItem(newHistoryKey, oldHistory)");
  const projectCommit = handler.indexOf('localStorage.setItem("acu-website-projects", JSON.stringify(saved))');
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
  const projectCommit = handler.indexOf('localStorage.setItem("acu-website-projects", JSON.stringify(saved))');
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
  const normalize = handler.indexOf("const restored = normalizeWebsite(entry.project, website)");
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
  assert.match(handler, /safeHistory\.slice\(-5\)\.reverse\(\)/);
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

test("local version snapshots strip Owner Keys from prior and new history entries", () => {
  const history = [{ version: 1, project: { projectId: "history-project", ownerKey: "history-private-key", name: "Old" } }];
  const result = appendLocalVersionSnapshot(history, { projectId: "history-project", ownerKey: "active-private-key", name: "Current" });
  assert.equal(result.history[0].project.ownerKey, undefined);
  assert.equal(result.history[1].project.ownerKey, undefined);
  assert.equal(result.history[1].project.name, "Current");
  assert.equal(history[0].project.ownerKey, "history-private-key");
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

test("a reload restores the last fully persisted project snapshot without losing nested data", () => {
  const storage = createStorage();
  const saved = {
    projectId: "reload-project",
    name: "Saved before reload",
    pages: [{ id: "home", sections: [{ id: "hero", content: { title: "Persisted title" } }] }],
    theme: { colors: { primary: "#123456" } }
  };
  assert.equal(persistCurrentWebsite(storage, saved), true);

  // A new editor instance reads the same device storage after reload.
  const restored = restoreCurrentWebsite(storage, value => structuredClone(value), () => ({ projectId: "fallback" }));
  assert.deepEqual(restored, saved);
  assert.notStrictEqual(restored, saved);
  assert.notStrictEqual(restored.pages, saved.pages);
});

test("reload with no saved project uses the supplied starter project", () => {
  const fallback = { projectId: "starter-after-reload", pages: [] };
  const restored = restoreCurrentWebsite(createStorage(), value => value, () => fallback);
  assert.strictEqual(restored, fallback);
});


test("debounced autosave cancels superseded edits and saves only the latest snapshot", () => {
  const scheduled = new Map();
  let nextId = 0;
  const schedule = (callback, delay) => {
    const id = ++nextId;
    scheduled.set(id, { callback, delay });
    return id;
  };
  const cancel = id => scheduled.delete(id);
  const saved = [];

  const cleanupFirst = scheduleCurrentWebsiteAutosave(
    schedule, cancel, () => saved.push("older"), 250
  );
  assert.equal(scheduled.size, 1);
  assert.equal([...scheduled.values()][0].delay, 250);
  cleanupFirst();
  assert.equal(scheduled.size, 0);

  const cleanupLatest = scheduleCurrentWebsiteAutosave(
    schedule, cancel, () => saved.push("latest"), 250
  );
  assert.equal(scheduled.size, 1);
  const [latest] = [...scheduled.values()];
  latest.callback();
  assert.deepEqual(saved, ["latest"]);
  cleanupLatest();
  assert.equal(scheduled.size, 0);
});

test("autosave effect cleanup cancels a pending debounce before the exit flush", () => {
  const scheduled = new Map();
  let nextId = 0;
  const schedule = callback => {
    const id = ++nextId;
    scheduled.set(id, callback);
    return id;
  };
  const cancel = id => scheduled.delete(id);
  let writes = 0;

  const cleanup = scheduleCurrentWebsiteAutosave(schedule, cancel, () => { writes += 1; }, 250);
  assert.equal(scheduled.size, 1);
  cleanup();
  assert.equal(scheduled.size, 0);
  assert.equal(writes, 0);
});


test("navigation flush persists the latest project on beforeunload and pagehide", () => {
  const storage = createStorage();
  const listeners = new Map();
  const target = {
    addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name) { listeners.delete(name); }
  };
  let latest = { projectId: "before-navigation", title: "Latest edit" };
  const cleanup = attachCurrentWebsiteFlush(target, () => latest, storage);
  assert.equal(listeners.has("beforeunload"), true);
  assert.equal(listeners.has("pagehide"), true);
  listeners.get("beforeunload")();
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), latest);
  latest = { ...latest, title: "Edit before pagehide" };
  listeners.get("pagehide")();
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), latest);
  cleanup();
  assert.equal(listeners.size, 0);
});


test("project switch flush saves the outgoing project before replacement", () => {
  const storage = createStorage();
  const outgoing = { projectId: "outgoing-project", pages: [{ id: "home", title: "Latest unsaved edit" }] };
  assert.equal(flushCurrentWebsiteBeforeSwitch(storage, outgoing), true);
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), outgoing);
});

test("project switch is blocked when the outgoing project cannot be flushed", () => {
  const errors = [];
  const blockedStorage = { setItem() { throw new Error("storage quota"); } };
  const outgoing = { projectId: "must-not-be-lost" };
  assert.equal(flushCurrentWebsiteBeforeSwitch(blockedStorage, outgoing, error => errors.push(error)), false);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /storage quota/);
});

test("storage quota and serialization failures preserve the last valid recoverable project", () => {
  const previous = {
    projectId: "last-valid-project",
    revision: 7,
    pages: [{ id: "home", title: "Previously saved content" }]
  };
  const storage = createStorage({ [CURRENT_WEBSITE_STORAGE_KEY]: JSON.stringify(previous) });
  const originalSerialized = storage.getItem(CURRENT_WEBSITE_STORAGE_KEY);
  const originalSetItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === CURRENT_WEBSITE_STORAGE_KEY && String(value).includes("new unsaved content")) {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    }
    originalSetItem(key, value);
  };

  const errors = [];
  const attempted = { projectId: "last-valid-project", revision: 8, title: "new unsaved content" };
  assert.equal(persistCurrentWebsite(storage, attempted, error => errors.push(error)), false);
  assert.equal(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY), originalSerialized);
  assert.deepEqual(
    restoreCurrentWebsite(storage, value => value, () => ({ projectId: "fallback" })),
    previous
  );

  assert.equal(persistCurrentWebsite(storage, { projectId: "invalid", value: 1n }, error => errors.push(error)), false);
  assert.equal(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY), originalSerialized);
  assert.deepEqual(
    restoreCurrentWebsite(storage, value => value, () => ({ projectId: "fallback" })),
    previous
  );
  assert.equal(errors.length, 2);
  assert.equal(errors[0].name, "QuotaExceededError");
});
