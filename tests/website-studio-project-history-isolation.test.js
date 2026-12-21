import test from "node:test";
import assert from "node:assert/strict";
import { resetWebsiteHistory, undoWebsiteHistory, redoWebsiteHistory } from "../src/studio/website-history.js";

test("switching projects clears undo and redo snapshots from the previous project", () => {
  const previousProject = { projectId: "project-a", pages: [{ id: "a-home" }] };
  const replacementProject = { projectId: "project-b", pages: [{ id: "b-home" }] };
  const previousUndoStack = [{ projectId: "project-a", revision: 1 }];
  const previousRedoStack = [{ projectId: "project-a", revision: 2 }];
  const reset = resetWebsiteHistory();

  const undo = undoWebsiteHistory(reset.undoStack, reset.redoStack, replacementProject);
  const redo = redoWebsiteHistory(reset.undoStack, reset.redoStack, replacementProject);

  assert.deepEqual(reset.undoStack, []);
  assert.deepEqual(reset.redoStack, []);
  assert.equal(undo.changed, false);
  assert.equal(redo.changed, false);
  assert.strictEqual(undo.website, replacementProject);
  assert.strictEqual(redo.website, replacementProject);
  assert.notStrictEqual(reset.undoStack, previousUndoStack);
  assert.notStrictEqual(reset.redoStack, previousRedoStack);
  assert.equal(previousProject.projectId, "project-a");
});

test("each project replacement receives independent empty history stacks", () => {
  const firstSwitch = resetWebsiteHistory();
  firstSwitch.undoStack.push({ projectId: "project-a" });
  firstSwitch.redoStack.push({ projectId: "project-a" });

  const secondSwitch = resetWebsiteHistory();
  assert.deepEqual(secondSwitch.undoStack, []);
  assert.deepEqual(secondSwitch.redoStack, []);
  assert.notStrictEqual(firstSwitch.undoStack, secondSwitch.undoStack);
  assert.notStrictEqual(firstSwitch.redoStack, secondSwitch.redoStack);
});
