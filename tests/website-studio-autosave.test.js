import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  clearSessionOwnerKeys,
  getSessionOwnerKey
} from "../src/studio/session-owner-key-vault.js";
import { auditPublicExportEntries } from "../src/studio/public-export-security.js";
import {
  CURRENT_WEBSITE_STORAGE_KEY,
  restoreCurrentWebsite,
  persistCurrentWebsite,
  attachCurrentWebsiteFlush,
  appendLocalVersionSnapshot,
  restoreSavedWebsiteProjects,
  persistSavedWebsiteProjects,
  restoreCloudProjectIndex,
  persistCloudProjectIndex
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
  assert.deepEqual(restored, { ...website, normalized: true, ownerKey: "" });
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

test("autosave writes the complete project and reports quota or serialization failures", () => {
  const storage = createStorage();
  const website = { id: "stable-project", projectId: "123e4567-e89b-42d3-a456-426614174000", ownerKey: "C".repeat(43), pages: [{ title: "Home" }] };
  assert.equal(persistCurrentWebsite(storage, website), true);
  assert.deepEqual(JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY)), { id: "stable-project", projectId: website.projectId, pages: [{ title: "Home" }] });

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
  assert.match(source, /}, 250\)/);
});


test("local project rename copies history before committing and reports cleanup failure", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const renameSavedProject =");
  const end = source.indexOf("\\n  };", start);
  const handler = source.slice(start, end);
  const historyRead = handler.indexOf("const oldHistory = localStorage.getItem(oldHistoryKey)");
  const historyCopy = handler.indexOf("localStorage.setItem(newHistoryKey, oldHistory)");
  const projectCommit = handler.indexOf("persistSavedWebsiteProjects(");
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
  const projectCommit = handler.indexOf("persistSavedWebsiteProjects(");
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
  assert.match(handler, /validHistory\.slice\(-5\)\.reverse\(\)/);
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


test("current-project autosave migrates legacy Owner Key to memory and persists no credential", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "A".repeat(43);
  const storage = createStorage({ [CURRENT_WEBSITE_STORAGE_KEY]: JSON.stringify({ projectId, ownerKey, title: "Legacy" }) });
  const restored = restoreCurrentWebsite(storage, value => value, () => ({}));
  assert.equal(restored.ownerKey, ownerKey);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);

  assert.equal(persistCurrentWebsite(storage, restored), true);
  const persisted = JSON.parse(storage.getItem(CURRENT_WEBSITE_STORAGE_KEY));
  assert.equal(persisted.projectId, projectId);
  assert.equal(Object.hasOwn(persisted, "ownerKey"), false);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  clearSessionOwnerKeys();
});

test("local version snapshots strip Owner Keys from current and historical versions", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "B".repeat(43);
  const result = appendLocalVersionSnapshot([
    { version: 1, project: { projectId, ownerKey, nested: [{ ownerKey, content: "old" }] } }
  ], { projectId, ownerKey, title: "new" });
  assert.equal(Object.hasOwn(result.history[0].project, "ownerKey"), false);
  assert.equal(Object.hasOwn(result.history[0].project.nested[0], "ownerKey"), false);
  assert.equal(Object.hasOwn(result.history[1].project, "ownerKey"), false);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  clearSessionOwnerKeys();
});


test("saved-project migration moves legacy keys to session memory and writes a sanitized copy", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "D".repeat(43);
  const storage = createStorage({
    "acu-website-projects": JSON.stringify({
      "Main site": { projectId, ownerKey, pages: [{ title: "Home" }] },
      "No identity": { title: "Draft" }
    })
  });
  const restored = restoreSavedWebsiteProjects(storage, "acu-website-projects", true);
  assert.equal(restored["Main site"].ownerKey, ownerKey);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  const persisted = JSON.parse(storage.getItem("acu-website-projects"));
  assert.equal(Object.hasOwn(persisted["Main site"], "ownerKey"), false);
  assert.deepEqual(persisted["Main site"].pages, [{ title: "Home" }]);
  assert.equal(restored["No identity"].title, "Draft");
  clearSessionOwnerKeys();
});

test("saved-project persistence strips nested credentials but keeps session credentials available", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "E".repeat(43);
  const storage = createStorage();
  assert.equal(persistSavedWebsiteProjects(storage, {
    Main: { projectId, ownerKey, settings: { nested: [{ ownerKey, keep: true }] } }
  }, "acu-website-projects", true), true);
  const persisted = JSON.parse(storage.getItem("acu-website-projects"));
  assert.equal(Object.hasOwn(persisted.Main, "ownerKey"), false);
  assert.equal(Object.hasOwn(persisted.Main.settings.nested[0], "ownerKey"), false);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  clearSessionOwnerKeys();
});

test("cloud-project index migration keeps metadata and removes persisted Owner Keys", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "F".repeat(43);
  const storage = createStorage({
    "acu-website-cloud-project-index": JSON.stringify([
      { projectId, ownerKey, projectName: "Cloud site", publishedUrl: "https://example.pages.dev" }
    ])
  });
  const restored = restoreCloudProjectIndex(storage, "acu-website-cloud-project-index", true);
  assert.equal(restored[0].ownerKey, ownerKey);
  assert.equal(restored[0].projectName, "Cloud site");
  const persisted = JSON.parse(storage.getItem("acu-website-cloud-project-index"));
  assert.equal(Object.hasOwn(persisted[0], "ownerKey"), false);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  clearSessionOwnerKeys();
});

test("cloud-project index persistence caps entries and never stores Owner Keys", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "G".repeat(43);
  const storage = createStorage();
  const entries = Array.from({ length: 55 }, (_, index) => ({ projectId, ownerKey, projectName: String(index) }));
  assert.equal(persistCloudProjectIndex(storage, entries, "acu-website-cloud-project-index", true), true);
  const persisted = JSON.parse(storage.getItem("acu-website-cloud-project-index"));
  assert.equal(persisted.length, 50);
  assert.equal(Object.hasOwn(persisted[0], "ownerKey"), false);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  clearSessionOwnerKeys();
});


test("Website Studio routes saved-project mutations through credential-safe persistence", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /const refreshSavedProjects = \(\) => \{[\s\S]*?restoreSavedWebsiteProjects\(\(\) => localStorage\)/);
  assert.match(source, /const saveProject = \(\) => \{[\s\S]*?persistSavedWebsiteProjects\(\(\) => localStorage, saved, key, ownerKeyStorageMigrationConfirmed\)/);
  for (const handlerName of ["renameSavedProject", "duplicateSavedProject", "deleteSavedProject"]) {
    const start = source.indexOf(`const ${handlerName} =`);
    const next = source.indexOf("\\n  const ", start + 1);
    const handler = source.slice(start, next < 0 ? source.length : next);
    assert.match(handler, /restoreSavedWebsiteProjects\(\(\) => localStorage\)/, handlerName);
    assert.match(handler, /persistSavedWebsiteProjects\(\(\) => localStorage, saved\)/, handlerName);
    assert.doesNotMatch(handler, /localStorage\.setItem\("acu-website-projects",\s*JSON\.stringify\(saved\)\)/, handlerName);
  }
});

test("cloud project UI offers session-only Owner Key re-entry and opens using the vault", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /const unlockProjectOwnerKey = \(projectId, value\) =>/);
  assert.match(source, /rememberSessionOwnerKey\(projectId, ownerKey\)/);
  assert.match(source, /getSessionOwnerKey\(entry\.projectId\) \|\| entry\.ownerKey/);
  assert.match(source, /Private Owner Key from backup/);
  assert.match(source, /Unlock for Session/);
  assert.match(source, /persistCloudProjectIndex\(\(\) => localStorage, cloudProjects\.slice\(0, 50\), "acu-website-cloud-project-index", ownerKeyStorageMigrationConfirmed\)/);
});


test("saved-project and cloud-index helpers preserve legacy credentials until cleanup is explicitly authorized", () => {
  clearSessionOwnerKeys();
  const projectId = "123e4567-e89b-42d3-a456-426614174000";
  const ownerKey = "H".repeat(43);
  const storage = createStorage({
    "acu-website-projects": JSON.stringify({ Main: { projectId, ownerKey } }),
    "acu-website-cloud-project-index": JSON.stringify([{ projectId, ownerKey, projectName: "Main" }])
  });
  restoreSavedWebsiteProjects(storage);
  restoreCloudProjectIndex(storage);
  assert.equal(JSON.parse(storage.getItem("acu-website-projects")).Main.ownerKey, ownerKey);
  assert.equal(JSON.parse(storage.getItem("acu-website-cloud-project-index"))[0].ownerKey, ownerKey);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  clearSessionOwnerKeys();
});


test("Owner Key storage cleanup requires explicit private-backup confirmation", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /const \[ownerKeyStorageMigrationConfirmed, setOwnerKeyStorageMigrationConfirmed\] = useState\(false\)/);
  assert.match(source, /const confirmOwnerKeyStorageMigration = \(\) => \{/);
  assert.match(source, /if \(!window\.confirm\([\s\S]*?private JSON backups[\s\S]*?\)\) return/);
  assert.match(source, /Remove stored Owner Keys/);
  assert.match(source, /setOwnerKeyStorageMigrationConfirmed\(true\)/);
});


test("Website Studio API and Owner Inbox consumers resolve credentials through the session vault", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /const getWebsiteOwnerKey = project => getSessionOwnerKey\(project\?\.projectId\) \|\| project\?\.ownerKey \|\| ""/);
  assert.match(source, /body: JSON\.stringify\(\{ projectId: website\.projectId, ownerKey: getWebsiteOwnerKey\(website\), siteName: website\.name \}\)/);
  assert.match(source, /Authorization: `Bearer \$\{getWebsiteOwnerKey\(website\)\}`/);
  assert.doesNotMatch(source, /ownerKey: website\.ownerKey/);
  assert.doesNotMatch(source, /Authorization: `Bearer \$\{website\.ownerKey\}`/);
});


test("public ZIP scanner blocks exact Owner Key exposure in generated HTML and source files", () => {
  const ownerKey = "OWNERKEY".repeat(6);
  const result = auditPublicExportEntries([
    { path: "index.html", content: "<main>safe</main>" },
    { path: "source/script.js", content: `const leaked = "${ownerKey}";` }
  ], ownerKey);
  assert.equal(result.safe, false);
  assert.deepEqual(result.findings, [{ path: "source/script.js", code: "owner_key_exposed" }]);
  assert.equal(JSON.stringify(result).includes(ownerKey), false);
});

test("public ZIP scanner blocks private credential patterns in generated text files", () => {
  const result = auditPublicExportEntries([
    { path: "react-source/src/App.jsx", content: 'const token = "sk-' + "A".repeat(28) + '";' },
    { path: "assets/font.woff2", content: "sk-" + "A".repeat(28) }
  ]);
  assert.equal(result.safe, false);
  assert.deepEqual(result.findings, [{ path: "react-source/src/App.jsx", code: "private_credential_pattern" }]);
});

test("public ZIP scanner ignores non-text binary media and allows normal public content", () => {
  const result = auditPublicExportEntries([
    { path: "assets/logo.png", content: "sk-" + "A".repeat(28) },
    { path: "index.html", content: "<h1>Welcome</h1><p>Contact us</p>" },
    { path: "react-source/package.json", content: '{"name":"my-site","private":true}' }
  ], "A".repeat(43));
  assert.deepEqual(result, { safe: true, findings: [] });
});

test("Website Studio scans actual generated ZIP text entries before creating the downloadable blob", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const scanAt = source.indexOf("const exportSecurity = auditPublicExportEntries(");
  const blobAt = source.indexOf("const blob = await zip.generateAsync(", scanAt);
  assert.ok(scanAt >= 0);
  assert.ok(blobAt > scanAt);
  assert.match(source.slice(scanAt, blobAt), /Object\.values\(zip\.files\)/);
  assert.match(source.slice(scanAt, blobAt), /getWebsiteOwnerKey\(website\)/);
  assert.match(source.slice(scanAt, blobAt), /if \(!exportSecurity\.safe\)/);
});
