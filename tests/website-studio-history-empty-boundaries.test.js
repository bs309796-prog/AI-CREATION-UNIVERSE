import test from "node:test";
import assert from "node:assert/strict";
import { undoWebsiteHistory, redoWebsiteHistory } from "../src/studio/website-history.js";

test("undo with an empty undo stack is a safe no-op", () => {
  const current = { projectId: "p1", pages: [{ id: "home", title: "Current" }] };
  const undoStack = [];
  const redoStack = [{ projectId: "p1", revision: 1 }];
  const result = undoWebsiteHistory(undoStack, redoStack, current);

  assert.equal(result.changed, false);
  assert.strictEqual(result.website, current);
  assert.strictEqual(result.undoStack, undoStack);
  assert.strictEqual(result.redoStack, redoStack);
  assert.deepEqual(undoStack, []);
  assert.deepEqual(redoStack, [{ projectId: "p1", revision: 1 }]);
});

test("redo with an empty redo stack is a safe no-op", () => {
  const current = { projectId: "p1", pages: [{ id: "home", title: "Current" }] };
  const undoStack = [{ projectId: "p1", revision: 1 }];
  const redoStack = [];
  const result = redoWebsiteHistory(undoStack, redoStack, current);

  assert.equal(result.changed, false);
  assert.strictEqual(result.website, current);
  assert.strictEqual(result.undoStack, undoStack);
  assert.strictEqual(result.redoStack, redoStack);
  assert.deepEqual(undoStack, [{ projectId: "p1", revision: 1 }]);
  assert.deepEqual(redoStack, []);
});

test("repeated empty-boundary undo and redo calls never mutate current state or history", () => {
  const current = { projectId: "p1", nested: { value: "unchanged" } };
  const undoStack = [];
  const redoStack = [];
  for (let index = 0; index < 3; index += 1) {
    const undone = undoWebsiteHistory(undoStack, redoStack, current);
    const redone = redoWebsiteHistory(undoStack, redoStack, current);
    assert.equal(undone.changed, false);
    assert.equal(redone.changed, false);
    assert.strictEqual(undone.website, current);
    assert.strictEqual(redone.website, current);
  }
  assert.deepEqual(current, { projectId: "p1", nested: { value: "unchanged" } });
  assert.deepEqual(undoStack, []);
  assert.deepEqual(redoStack, []);
});
