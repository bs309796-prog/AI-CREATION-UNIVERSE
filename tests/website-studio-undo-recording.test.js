import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordWebsiteHistoryChange } from "../src/studio/website-history.js";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("each committed website transition appends one previous snapshot", () => {
  const first = { projectId: "project-1", name: "Before", pages: [] };
  const second = { projectId: "project-1", name: "After first edit", pages: [] };
  const third = { projectId: "project-1", name: "After second edit", pages: [] };
  const firstRecord = recordWebsiteHistoryChange([], [], first);
  const secondRecord = recordWebsiteHistoryChange(firstRecord.undoStack, firstRecord.redoStack, second);
  assert.deepEqual(secondRecord.undoStack, [first, second]);
  assert.equal(secondRecord.undoStack.length, 2);
  assert.deepEqual(secondRecord.redoStack, []);
});

test("Website Studio records history once in the website transition effect", () => {
  const historyCalls = source.match(/recordWebsiteHistoryChange\(/g) || [];
  assert.equal(historyCalls.length, 1);
  const historyCall = source.indexOf("recordWebsiteHistoryChange(");
  const effectStart = source.lastIndexOf("useEffect(() => {", historyCall);
  const effectEnd = source.indexOf("}, [website]);", historyCall);
  assert.ok(effectStart >= 0 && historyCall > effectStart && effectEnd > historyCall);
  const effect = source.slice(effectStart, effectEnd);
  assert.match(effect, /previousWebsiteRef\.current/);
  assert.match(effect, /previousWebsiteRef\.current = website/);
  assert.match(effect, /undoStackRef\.current = history\.undoStack/);
  assert.match(effect, /setUndoStack\(history\.undoStack\)/);
});

test("normal editor mutations share the single state-transition history path", () => {
  assert.match(source, /const updateWebsite = \(changes\) => setWebsite\(current =>/);
  assert.match(source, /const updatePage = \(pageId, changes\) => \{/);
  assert.match(source, /const updateSection = \(sectionId, changes\) => \{/);
  assert.match(source, /const addSection = \(type\) => \{/);
  assert.match(source, /const moveSection = \(index, direction\) => \{/);
  assert.match(source, /const replaceWebsiteAndResetHistory = nextWebsite =>/);
});
