import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WEBSITE_HISTORY_LIMIT,
  recordWebsiteHistoryChange,
  undoWebsiteHistory,
  redoWebsiteHistory,
  getWebsiteHistoryShortcut
} from "../src/studio/website-history.js";

test("new edits append one prior snapshot and clear the redo branch", () => {
  const result = recordWebsiteHistoryChange(["v1"], ["v3"], "v2");
  assert.deepEqual(result, { undoStack: ["v1", "v2"], redoStack: [] });
});

test("undo and redo restore snapshots in reverse order", () => {
  const undone = undoWebsiteHistory(["v1", "v2"], [], "v3");
  assert.deepEqual(undone, {
    changed: true, website: "v2", undoStack: ["v1"], redoStack: ["v3"]
  });
  const redone = redoWebsiteHistory(undone.undoStack, undone.redoStack, undone.website);
  assert.deepEqual(redone, {
    changed: true, website: "v3", undoStack: ["v1", "v2"], redoStack: []
  });
});

test("undo and redo at empty boundaries are safe no-ops", () => {
  assert.deepEqual(undoWebsiteHistory([], [], "current"), {
    changed: false, website: "current", undoStack: [], redoStack: []
  });
  assert.deepEqual(redoWebsiteHistory(["past"], [], "current"), {
    changed: false, website: "current", undoStack: ["past"], redoStack: []
  });
});

test("undo and redo retain at most 50 snapshots in either direction", () => {
  assert.equal(WEBSITE_HISTORY_LIMIT, 50);
  let undoStack = Array.from({ length: 55 }, (_, index) => index);
  let redoStack = [];
  let currentWebsite = 55;
  while (undoStack.length) {
    const result = undoWebsiteHistory(undoStack, redoStack, currentWebsite);
    undoStack = result.undoStack;
    redoStack = result.redoStack;
    currentWebsite = result.website;
    assert.ok(redoStack.length <= WEBSITE_HISTORY_LIMIT);
  }
  assert.equal(redoStack.length, WEBSITE_HISTORY_LIMIT);
  while (redoStack.length) {
    const result = redoWebsiteHistory(undoStack, redoStack, currentWebsite);
    undoStack = result.undoStack;
    redoStack = result.redoStack;
    currentWebsite = result.website;
    assert.ok(undoStack.length <= WEBSITE_HISTORY_LIMIT);
  }
  assert.equal(undoStack.length, WEBSITE_HISTORY_LIMIT);
  assert.equal(redoStack.length, 0);
});

test("a new edit after undo clears redo history", () => {
  const undone = undoWebsiteHistory(["v1", "v2"], [], "v3");
  const branched = recordWebsiteHistoryChange(undone.undoStack, undone.redoStack, "v2");
  assert.deepEqual(branched, { undoStack: ["v1", "v2"], redoStack: [] });
});

test("React history effect reads current stack refs instead of stale effect closures", () => {
  const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /const undoStackRef = useRef\(undoStack\)/);
  assert.match(source, /const redoStackRef = useRef\(redoStack\)/);
  assert.match(source, /recordWebsiteHistoryChange\(undoStackRef\.current, redoStackRef\.current, previousWebsiteRef\.current\)/);
  assert.match(source, /undoWebsiteHistory\(undoStackRef\.current, redoStackRef\.current, website\)/);
  assert.match(source, /redoWebsiteHistory\(undoStackRef\.current, redoStackRef\.current, website\)/);
});


test("history shortcuts support Ctrl/Cmd+Z, Shift+Z and Ctrl+Y", () => {
  const target = { isContentEditable: false, closest: () => null };
  assert.equal(getWebsiteHistoryShortcut({ key: "z", ctrlKey: true, target }), "undo");
  assert.equal(getWebsiteHistoryShortcut({ key: "Z", metaKey: true, shiftKey: true, target }), "redo");
  assert.equal(getWebsiteHistoryShortcut({ key: "y", ctrlKey: true, target }), "redo");
});

test("history shortcuts do not intercept native editing inside form controls", () => {
  const input = { isContentEditable: false, closest: selector => selector.includes("input") ? {} : null };
  const editable = { isContentEditable: true, closest: () => null };
  assert.equal(getWebsiteHistoryShortcut({ key: "z", ctrlKey: true, target: input }), null);
  assert.equal(getWebsiteHistoryShortcut({ key: "z", metaKey: true, target: editable }), null);
});

test("history shortcuts require a command modifier and reject Alt combinations", () => {
  const target = { isContentEditable: false, closest: () => null };
  assert.equal(getWebsiteHistoryShortcut({ key: "z", target }), null);
  assert.equal(getWebsiteHistoryShortcut({ key: "z", ctrlKey: true, altKey: true, target }), null);
  assert.equal(getWebsiteHistoryShortcut({ key: "Escape", ctrlKey: true, target }), null);
});


test("replacing local, imported, cloud or restored projects clears both history stacks", () => {
  const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /const replaceWebsiteAndResetHistory = nextWebsite =>/);
  assert.match(source, /historyProjectIdRef\.current = nextWebsite\.projectId/);
  assert.match(source, /previousWebsiteRef\.current = nextWebsite/);
  assert.match(source, /skipHistoryRef\.current = true/);
  assert.match(source, /const resetHistory = resetWebsiteHistory\(\)/);
  assert.match(source, /undoStackRef\.current = resetHistory\.undoStack/);
  assert.match(source, /redoStackRef\.current = resetHistory\.redoStack/);
  assert.match(source, /setUndoStack\(resetHistory\.undoStack\)/);
  assert.match(source, /setRedoStack\(resetHistory\.redoStack\)/);
  assert.match(source, /setActiveSectionId\(null\);[\s\S]*?setSelectedSectionIds\(\[\]\);[\s\S]*?setWebsite\(nextWebsite\)/);
  assert.equal((source.match(/replaceWebsiteAndResetHistory\(/g) || []).length, 15);
});


test("existing HTML, ZIP and folder imports reset history when replacing the active project", () => {
  const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const htmlImport = source.match(/const importExistingHTML = async \(event\) => \{[\s\S]*?\n  \};/);
  const importedWebsite = source.match(/const applyImportedWebsite = \(imported, sourceLabel\) => \{[\s\S]*?\n  \};/);
  assert.ok(htmlImport, "existing HTML import handler must exist");
  assert.ok(importedWebsite, "shared ZIP/folder import handler must exist");
  assert.match(htmlImport[0], /replaceWebsiteAndResetHistory\(next\)/);
  assert.match(importedWebsite[0], /replaceWebsiteAndResetHistory\(next\)/);
  assert.doesNotMatch(htmlImport[0], /setWebsite\(next\)/);
  assert.doesNotMatch(importedWebsite[0], /setWebsite\(next\)/);
});


test("Undo and Redo toolbar controls expose clear names and disable at empty history boundaries", () => {
  const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /onClick=\{undoWebsiteChange\} disabled=\{!undoStack\.length\} title="Undo last website change">↶ Undo/);
  assert.match(source, /onClick=\{redoWebsiteChange\} disabled=\{!redoStack\.length\} title="Redo undone website change">↷ Redo/);
});

test("keyboard history shortcuts are scoped to Website Studio and do not cancel unrelated page shortcuts", () => {
  const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const handleHistoryShortcut = event =>");
  const end = source.indexOf("window.addEventListener(\"keydown\", handleHistoryShortcut)", start);
  assert.ok(start >= 0 && end > start, "Website Studio shortcut handler must be registered");
  const handler = source.slice(start, end);
  assert.match(handler, /event\.target\?\.closest\?\.\("\.website-studio-workspace"\)/);
  assert.ok(handler.indexOf("if (!action) return;") < handler.indexOf("event.preventDefault()"));
  assert.match(source, /return \(\) => window\.removeEventListener\(\"keydown\", handleHistoryShortcut\)/);
});
