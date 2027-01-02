import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const start = source.indexOf("const reviseWebsiteWithAI = async");
const end = source.indexOf("const generateCodeWebsite = async", start);
const handler = source.slice(start, end);

test("AI revision merges current project identity and user-managed settings after content edits", () => {
  assert.ok(start >= 0 && end > start, "revision handler must be present");
  for (const field of [
    "projectId", "ownerKey", "publishedUrl", "hostingProvider",
    "customDomain", "sharedDomain", "customCode", "header", "footer"
  ]) {
    assert.ok(handler.includes(field + ": current." + field), field + " must remain attached to the current project");
  }
  assert.ok(handler.includes("const revised = normalizeWebsite({"));
  assert.ok(handler.includes("...current"));
  assert.ok(handler.includes("pages: revisedPages"));
  assert.ok(handler.includes("current.pages[pageIndex]"));
  assert.ok(handler.includes("previousPage?.sections?.[sectionIndex]"));
});


test("selected page and section AI edits are wired to explicit selection controls", () => {
  assert.ok(source.includes('onClick={() => reviseSelectedWithAI("page", { pageId: activePageId })}'));
  assert.ok(source.includes('onClick={() => reviseSelectedWithAI("section", { pageId: activePageId, sectionId: activeSectionId })}'));
  assert.ok(source.includes('disabled={loading || !website.pages?.length || !activeSectionId}'));
});

test("selected AI revision stages a scoped before/after patch without applying it immediately", () => {
  const selectedStart = source.indexOf("const reviseSelectedWithAI = async");
  const applyStart = source.indexOf("const applyPendingAIRevision =");
  assert.ok(selectedStart >= 0 && applyStart > selectedStart, "selected revision handler must be present");
  const selectedHandler = source.slice(selectedStart, applyStart);
  assert.ok(selectedHandler.includes('mode: "reviseSelection"'));
  assert.ok(selectedHandler.includes("selection"));
  assert.ok(selectedHandler.includes("data.patch.scope !== scope"));
  assert.ok(selectedHandler.includes("before: JSON.parse(JSON.stringify(before))"));
  assert.ok(selectedHandler.includes("after: JSON.parse(JSON.stringify(data.patch.value))"));
  assert.ok(selectedHandler.includes("setPendingAIRevision({"));
  assert.ok(!selectedHandler.includes("replaceWebsiteAndResetHistory("), "suggestion must not be applied before confirmation");
});

test("selected AI revision displays field differences and requires confirm or discard", () => {
  assert.ok(source.includes('aria-label="Review selected AI changes"'));
  assert.ok(source.includes("pendingAIRevision.before[key]"));
  assert.ok(source.includes("pendingAIRevision.after[key]"));
  assert.ok(source.includes("onClick={applyPendingAIRevision}"));
  assert.ok(source.includes("onClick={discardPendingAIRevision}"));
  assert.ok(source.includes("AI suggestion discarded. Your website was not changed."));
});

test("selected AI revision retry repeats the same page or section scope", () => {
  assert.ok(source.includes('lastGenerationMode === "selection-page" ? reviseSelectedWithAI("page", lastGenerationSelection)'));
  assert.ok(source.includes('lastGenerationMode === "selection-section" ? reviseSelectedWithAI("section", lastGenerationSelection)'));
});
