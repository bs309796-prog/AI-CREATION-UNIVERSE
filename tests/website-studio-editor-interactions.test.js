import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBoundedIntegerDraft } from "../src/studio/bounded-number.js";
import { toggleWebsiteStudioSectionSelection } from "../src/studio/section-selection.js";

test("bounded numeric draft rounds and clamps to inclusive minimum and maximum", () => {
  assert.equal(normalizeBoundedIntegerDraft("24.4", 24, 160), 24);
  assert.equal(normalizeBoundedIntegerDraft("24.6", 24, 160), 25);
  assert.equal(normalizeBoundedIntegerDraft("-10", 0, 40), 0);
  assert.equal(normalizeBoundedIntegerDraft("999", 0, 90), 90);
});

test("bounded numeric draft rejects empty, non-finite and invalid bounds", () => {
  for (const draft of ["", "   ", "abc", "Infinity", "-Infinity", "NaN"]) {
    assert.equal(normalizeBoundedIntegerDraft(draft, 0, 100), null, draft);
  }
  assert.equal(normalizeBoundedIntegerDraft("5", 10, 0), null);
});

test("layer multi-selection toggles the selected item and preserves a valid active item", () => {
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["a"], "b", "a"),
    { selectedSectionIds: ["a", "b"], activeSectionId: "b" }
  );
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["a", "b"], "a", "b"),
    { selectedSectionIds: ["b"], activeSectionId: "b" }
  );
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["a"], "a", "a"),
    { selectedSectionIds: [], activeSectionId: null }
  );
});

test("layer selection recovers safely from missing or malformed selection state", () => {
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(null, "new-section", null),
    { selectedSectionIds: ["new-section"], activeSectionId: "new-section" }
  );
});
