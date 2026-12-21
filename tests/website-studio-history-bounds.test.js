import test from "node:test";
import assert from "node:assert/strict";
import { WEBSITE_HISTORY_LIMIT, recordWebsiteHistoryChange, undoWebsiteHistory, redoWebsiteHistory } from "../src/studio/website-history.js";

test("recording changes retains only the newest bounded undo snapshots", () => {
  const snapshots = Array.from({ length: WEBSITE_HISTORY_LIMIT + 7 }, (_, index) => ({
    projectId: "p1", revision: index + 1
  }));
  const result = snapshots.reduce(
    (history, snapshot) => recordWebsiteHistoryChange(history.undoStack, history.redoStack, snapshot),
    { undoStack: [], redoStack: [] }
  );

  assert.equal(result.undoStack.length, WEBSITE_HISTORY_LIMIT);
  assert.deepEqual(result.undoStack, snapshots.slice(-WEBSITE_HISTORY_LIMIT));
  assert.deepEqual(result.redoStack, []);
});

test("undo and redo both enforce the same history bound", () => {
  const undoStack = Array.from({ length: WEBSITE_HISTORY_LIMIT + 1 }, (_, index) => ({
    projectId: "p1", revision: index + 1
  }));
  const redoStack = Array.from({ length: WEBSITE_HISTORY_LIMIT }, (_, index) => ({
    projectId: "p1", redoRevision: index + 1
  }));
  const current = { projectId: "p1", revision: "current" };

  const undone = undoWebsiteHistory(undoStack, redoStack, current);
  assert.equal(undone.undoStack.length, WEBSITE_HISTORY_LIMIT);
  assert.equal(undone.redoStack.length, WEBSITE_HISTORY_LIMIT);
  assert.strictEqual(undone.redoStack.at(-1), current);

  const redone = redoWebsiteHistory(undone.undoStack, undone.redoStack, undone.website);
  assert.equal(redone.undoStack.length, WEBSITE_HISTORY_LIMIT);
  assert.equal(redone.redoStack.length, WEBSITE_HISTORY_LIMIT - 1);
});

test("history limit is a positive finite integer", () => {
  assert.equal(Number.isSafeInteger(WEBSITE_HISTORY_LIMIT), true);
  assert.ok(WEBSITE_HISTORY_LIMIT > 0);
});
