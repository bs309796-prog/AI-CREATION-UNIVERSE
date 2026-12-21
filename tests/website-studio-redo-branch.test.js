import test from "node:test";
import assert from "node:assert/strict";
import { recordWebsiteHistoryChange, undoWebsiteHistory, redoWebsiteHistory } from "../src/studio/website-history.js";

test("a new edit after undo clears the redo branch", () => {
  const first = { projectId: "p1", revision: 1 };
  const second = { projectId: "p1", revision: 2 };
  const undone = undoWebsiteHistory([first], [], second);
  assert.equal(undone.changed, true);
  assert.deepEqual(undone.redoStack, [second]);

  const third = { projectId: "p1", revision: 3 };
  const edited = recordWebsiteHistoryChange(undone.undoStack, undone.redoStack, undone.website);
  assert.deepEqual(edited.undoStack, [first]);
  assert.deepEqual(edited.redoStack, []);

  const redo = redoWebsiteHistory(edited.undoStack, edited.redoStack, third);
  assert.equal(redo.changed, false);
  assert.strictEqual(redo.website, third);
});

test("successive edits after undo preserve only the new linear history branch", () => {
  const first = { projectId: "p1", revision: 1 };
  const second = { projectId: "p1", revision: 2 };
  const third = { projectId: "p1", revision: 3 };
  const fourth = { projectId: "p1", revision: 4 };

  const undone = undoWebsiteHistory([first, second], [], third);
  const firstEdit = recordWebsiteHistoryChange(undone.undoStack, undone.redoStack, undone.website);
  const secondEdit = recordWebsiteHistoryChange(firstEdit.undoStack, firstEdit.redoStack, fourth);

  assert.deepEqual(secondEdit.undoStack, [first, second, fourth]);
  assert.deepEqual(secondEdit.redoStack, []);
  const noRedo = redoWebsiteHistory(secondEdit.undoStack, secondEdit.redoStack, fourth);
  assert.equal(noRedo.changed, false);
  assert.strictEqual(noRedo.website, fourth);
});
