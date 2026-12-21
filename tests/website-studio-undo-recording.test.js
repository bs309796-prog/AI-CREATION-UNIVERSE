import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordWebsiteHistoryChange } from "../src/studio/website-history.js";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("one committed website state transition appends exactly one previous snapshot", () => {
  const previous = { projectId: "project-1", name: "Before", pages: [] };
  const next = { projectId: "project-1", name: "After", pages: [] };
  const undo = [];
  const redo = [{ projectId: "project-1", name: "future", pages: [] }];
  const result = recordWebsiteHistoryChange(undo, redo, previous);
  assert.equal(result.undoStack.length, 1);
  assert.strictEqual(result.undoStack[0], previous);
  assert.deepEqual(result.redoStack, []);
  assert.deepEqual(undo, []);
  assert.equal(redo.length, 1);
  assert.notStrictEqual(next, previous);
});

test("Website Studio records history only in the website transition effect", () => {
  assert.equal((source.match(/recordWebsiteHistoryChange\(/g) || []).length, 1);
  const effectStart = source.indexOf("useEffect(() => {", source.indexOf("const replaceWebsiteAndResetHistory"));
  const historyCall = source.indexOf("recordWebsiteHistoryChange(", effectStart);
  const effectEnd = source.indexOf("}, [website]);", historyCall);
  assert.ok(effectStart >= 0 && historyCall > effectStart && effectEnd > historyCall);
  const effect = source.slice(effectStart, effectEnd);
  assert.match(effect, /previousWebsiteRef\.current/);
  assert.match(effect, /previousWebsiteRef\.current = website/);
  assert.match(effect, /undoStackRef\.current = history\.undoStack/);
  assert.match(effect, /setUndoStack\(history\.undoStack\)/);
});

test("normal editor mutations use website state updates and are not individually double-recorded", () => {
  const historyHelpers = source.match(/recordWebsiteHistoryChange\(/g) || [];
  assert.equal(historyHelpers.length, 1, "mutations must not add a second manual history record");
  assert.match(source, /const updateWebsite = \(changes\) => setWebsite\(current =>/);
  assert.match(source, /const updatePage = \(pageId, changes\) => \{/);
  assert.match(source, /const updateSection = \(sectionId, changes\) => \{/);
  assert.match(source, /const addSection = \(type\) => \{/);
  assert.match(source, /const moveSection = \(index, direction\) => \{/);
  assert.match(source, /const replaceWebsiteAndResetHistory = nextWebsite =>/);
});
