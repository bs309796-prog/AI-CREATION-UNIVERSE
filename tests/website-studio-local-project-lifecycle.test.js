import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourcePromise = readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function handler(source, declaration, nextDeclaration) {
  const start = source.indexOf(declaration);
  assert.ok(start >= 0, declaration + " exists");
  const end = source.indexOf(nextDeclaration, start + declaration.length);
  assert.ok(end > start, "next handler boundary exists after " + declaration);
  return source.slice(start, end);
}

test("startup migration strips legacy Owner Keys from saved projects and local history", async () => {
  const source = await sourcePromise;
  assert.match(source, /const sanitizeLocalProjectMap = source =>/);
  assert.match(source, /stripOwnerKeyFromPersistedProject\(project\)/);
  assert.match(source, /for \(let index = 0; index < localStorage\.length; index \+= 1\)/);
  assert.match(source, /key\?\.startsWith\("acu-website-history-"\)/);
  assert.match(source, /sanitizeLocalHistory\(parsedHistory\)/);
  assert.match(source, /Legacy Owner Keys were moved into this browser session and removed from device storage/);
});

test("local project list reads device storage, normalizes entries and sorts by name", async () => {
  const source = await sourcePromise;
  const refresh = handler(source, "const refreshSavedProjects =", "const openSavedProject =");
  assert.match(refresh, /localStorage\.getItem\("acu-website-projects"\)/);
  assert.match(refresh, /sanitizeLocalProjectMap\(source\)/);
  assert.match(refresh, /localStorage\.setItem\("acu-website-projects", JSON\.stringify\(safe\)\)/);
  assert.ok(refresh.includes("Object.entries(saved).map(([name, project]) => ({ name, project }))"));
  assert.match(refresh, /entries\.sort\(\(a, b\) => a\.name\.localeCompare\(b\.name\)\)/);
  assert.match(refresh, /setSavedProjects\(\[\]\)/);
  assert.match(refresh, /Could not read saved projects on this device\./);
});

test("opening a local project protects outgoing edits before replacing the active editor", async () => {
  const source = await sourcePromise;
  const open = handler(source, "const openSavedProject =", "const renameSavedProject =");
  const flush = open.indexOf("flushCurrentWebsiteBeforeSwitch(");
  const normalize = open.indexOf("normalizeWebsite(entry.project, website)");
  const replace = open.indexOf("replaceWebsiteAndResetHistory(loaded)");
  assert.ok(flush >= 0 && normalize > flush && replace > normalize);
  assert.match(open, /if \(!flushCurrentWebsiteBeforeSwitch\([\s\S]*?\)\)\s*\{/);
  assert.match(open, /Project switch cancelled because the current changes could not be saved/);
  assert.match(open, /setProjectName\(name\)/);
  assert.match(open, /setActivePageId\(loaded\.pages\[0\]\?\.id \|\| null\)/);
  assert.match(open, /Could not open the saved project[\s\S]*current editor content was not replaced/);
});

test("renaming a local project rejects collisions and copies history before committing", async () => {
  const source = await sourcePromise;
  const rename = handler(source, "const renameSavedProject =", "const duplicateSavedProject =");
  const copy = rename.indexOf("localStorage.setItem(newHistoryKey, oldHistory)");
  const commit = rename.indexOf('localStorage.setItem("acu-website-projects", JSON.stringify(saved))');
  assert.match(rename, /window\.prompt\("Enter a new project name:"/);
  assert.match(rename, /Object\.prototype\.hasOwnProperty\.call\(saved, nextName\)/);
  assert.ok(copy >= 0 && commit > copy);
  assert.match(rename, /delete saved\[name\]/);
  assert.match(rename, /if \(projectName === name\) setProjectName\(nextName\)/);
  assert.match(rename, /Could not rename the local project\./);
});

test("duplicating a local project creates fresh private identity and clears publication metadata", async () => {
  const source = await sourcePromise;
  const duplicate = handler(source, "const duplicateSavedProject =", "const deleteSavedProject =");
  assert.match(duplicate, /const original = saved\[name\]/);
  assert.match(duplicate, /while \(Object\.prototype\.hasOwnProperty\.call\(saved, nextName\)\)/);
  assert.match(duplicate, /projectId: makeProjectId\(\)/);
  assert.match(duplicate, /ownerKey: makeOwnerKey\(\)/);
  assert.match(duplicate, /setOwnerCredential\(duplicate\.projectId, duplicate\.ownerKey\)/);
  assert.match(duplicate, /stripOwnerKeyFromPersistedProject\(duplicate\)/);
  assert.match(duplicate, /only in this browser session/);
  assert.match(duplicate, /publishedUrl: ""/);
  assert.match(duplicate, /customDomain: null/);
  assert.match(duplicate, /sharedDomain: null/);
  assert.match(duplicate, /localStorage\.setItem\("acu-website-projects", JSON\.stringify\(saved\)\)/);
  assert.match(duplicate, /Could not duplicate the local project/);
});

test("deleting a local project requires confirmation and leaves cloud and published copies untouched", async () => {
  const source = await sourcePromise;
  const remove = handler(source, "const deleteSavedProject =", "const loadVersionHistory =");
  assert.match(remove, /window\.confirm\([\s\S]*?Delete the local saved copy/);
  assert.match(remove, /delete saved\[name\]/);
  assert.match(remove, /localStorage\.setItem\("acu-website-projects", JSON\.stringify\(saved\)\)/);
  assert.match(remove, /localStorage\.removeItem\(\`acu-website-history-\$\{slugify\(name\)\}\`\)/);
  assert.match(remove, /Cloud copy and published website are unchanged/);
  assert.match(remove, /Could not delete the local saved copy\./);
});

test("saving a local project requires a name and confirms overwrite before changing the saved entry", async () => {
  const source = await sourcePromise;
  const save = handler(source, "const saveProject =", "const loadProject =");
  const confirm = save.indexOf("window.confirm(");
  const write = save.indexOf("Object.defineProperty(saved, name");
  const persist = save.indexOf('localStorage.setItem(key, JSON.stringify(saved))');
  assert.match(save, /const name = projectName\.trim\(\)\.slice\(0, 80\)/);
  assert.ok(confirm >= 0 && write > confirm && persist > write);
  assert.match(save, /Save cancelled\. The existing saved project was kept unchanged\./);
  assert.match(save, /value: stripOwnerKeyFromPersistedProject\(website\)/);
  assert.match(save, /sanitizeLocalProjectMap\(parsedSaved\)/);
  assert.match(save, /sanitizeLocalHistory\(/);
  assert.match(save, /New project saved on this device\. It is not cloud-synced\./);
  assert.match(save, /Existing project updated on this device\. It is not cloud-synced\./);
});
