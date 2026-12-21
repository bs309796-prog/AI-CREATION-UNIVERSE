import test from "node:test";
import assert from "node:assert/strict";
import { redoWebsiteHistory, undoWebsiteHistory } from "../src/studio/website-history.js";

test("redo restores the exact next snapshot after one undo", () => {
  const before = { projectId: "p1", title: "Before", pages: [{ id: "home", name: "Home" }] };
  const after = { projectId: "p1", title: "After", pages: [{ id: "home", name: "Updated home" }] };

  const undone = undoWebsiteHistory([before], [], after);
  assert.equal(undone.changed, true);
  assert.strictEqual(undone.website, before);

  const redone = redoWebsiteHistory(undone.undoStack, undone.redoStack, undone.website);
  assert.equal(redone.changed, true);
  assert.strictEqual(redone.website, after);
  assert.deepEqual(redone.undoStack, [before]);
  assert.deepEqual(redone.redoStack, []);
});

test("redo restores multiple snapshots in their original order", () => {
  const first = { projectId: "p1", revision: 1 };
  const second = { projectId: "p1", revision: 2 };
  const third = { projectId: "p1", revision: 3 };

  const undoThird = undoWebsiteHistory([first, second], [], third);
  const undoSecond = undoWebsiteHistory(undoThird.undoStack, undoThird.redoStack, undoThird.website);
  assert.strictEqual(undoSecond.website, first);

  const redoSecond = redoWebsiteHistory(undoSecond.undoStack, undoSecond.redoStack, undoSecond.website);
  assert.strictEqual(redoSecond.website, second);
  const redoThird = redoWebsiteHistory(redoSecond.undoStack, redoSecond.redoStack, redoSecond.website);
  assert.strictEqual(redoThird.website, third);
  assert.deepEqual(redoThird.undoStack, [first, second]);
  assert.deepEqual(redoThird.redoStack, []);
});

test("redo preserves exact nested project data without mutation", () => {
  const previous = { projectId: "p1", pages: [{ id: "home", sections: [{ id: "hero", content: "Old" }] }] };
  const current = { projectId: "p1", pages: [{ id: "home", sections: [{ id: "hero", content: "New" }] }] };
  const redoStack = [current];
  const result = redoWebsiteHistory([previous], redoStack, previous);

  assert.strictEqual(result.website, current);
  assert.strictEqual(result.website.pages[0].sections[0].content, "New");
  assert.deepEqual(redoStack, [current]);
  assert.deepEqual(result.undoStack, [previous, previous]);
  assert.deepEqual(result.redoStack, []);
});
