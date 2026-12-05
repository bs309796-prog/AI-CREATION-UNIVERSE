import test from "node:test";
import assert from "node:assert/strict";
import { toggleWebsiteStudioSectionSelection, removeWebsiteStudioSectionFromSelection } from "../src/studio/section-selection.js";

test("Ctrl/Cmd-clicking the active section selects the remaining section as active", () => {
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["hero", "features"], "features", "features"),
    { selectedSectionIds: ["hero"], activeSectionId: "hero" }
  );
});

test("Ctrl/Cmd-clicking a non-active selected section preserves the current active section", () => {
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["hero", "features", "faq"], "features", "faq"),
    { selectedSectionIds: ["hero", "faq"], activeSectionId: "faq" }
  );
});

test("Ctrl/Cmd-clicking a new section adds it and makes it the active editor section", () => {
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["hero"], "features", "hero"),
    { selectedSectionIds: ["hero", "features"], activeSectionId: "features" }
  );
});

test("Removing the last selected section clears the active editor section", () => {
  assert.deepEqual(
    toggleWebsiteStudioSectionSelection(["hero"], "hero", "hero"),
    { selectedSectionIds: [], activeSectionId: null }
  );
});

test("deleting the active selected section keeps the last remaining selection active", () => {
  assert.deepEqual(
    removeWebsiteStudioSectionFromSelection(["hero", "features", "faq"], "faq", "faq"),
    { selectedSectionIds: ["hero", "features"], activeSectionId: "features" }
  );
});

test("deleting a non-active selected section preserves the current active section", () => {
  assert.deepEqual(
    removeWebsiteStudioSectionFromSelection(["hero", "features", "faq"], "features", "faq"),
    { selectedSectionIds: ["hero", "faq"], activeSectionId: "faq" }
  );
});

test("deleting the last selected section clears the active editor target", () => {
  assert.deepEqual(
    removeWebsiteStudioSectionFromSelection(["hero"], "hero", "hero"),
    { selectedSectionIds: [], activeSectionId: null }
  );
});
