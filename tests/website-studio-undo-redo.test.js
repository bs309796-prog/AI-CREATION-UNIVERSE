import test from "node:test";
import assert from "node:assert/strict";
import {
  WEBSITE_HISTORY_LIMIT,
  recordWebsiteHistoryChange,
  undoWebsiteHistory,
  redoWebsiteHistory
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

test("both history directions retain at most 50 snapshots", () => {
  const snapshots = Array.from({ length: 55 }, (_, index) => index);
  const recorded = recordWebsiteHistoryChange(snapshots, [], 55);
  assert.equal(WEBSITE_HISTORY_LIMIT, 50);
  assert.equal(recorded.undoStack.length, 50);
  assert.deepEqual(recorded.undoStack, Array.from({ length: 50 }, (_, index) => index + 6));
  const undone = undoWebsiteHistory(recorded.undoStack, [], 56);
  assert.equal(undone.redoStack.length, 1);
  const redone = redoWebsiteHistory(undone.undoStack, Array.from({ length: 55 }, (_, index) => index), 57);
  assert.equal(redone.undoStack.length, 50);
  assert.deepEqual(redone.undoStack, [...Array.from({ length: 49 }, (_, index) => index + 6), 57]);
  assert.equal(redone.redoStack.length, 50);
});

test("a new edit after undo clears redo history", () => {
  const undone = undoWebsiteHistory(["v1", "v2"], [], "v3");
  const branched = recordWebsiteHistoryChange(undone.undoStack, undone.redoStack, "v2");
  assert.deepEqual(branched, { undoStack: ["v1", "v2"], redoStack: [] });
});
