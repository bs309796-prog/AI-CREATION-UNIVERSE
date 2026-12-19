import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

test("Website Studio generation and section controls have programmatic labels", () => {
  const controlIds = [
    "ws-project-name",
    "ws-generation-prompt",
    "ws-add-section-type",
    "ws-section-padding-y",
    "ws-section-padding-y-exact",
    "ws-section-corner-radius",
    "ws-section-corner-radius-exact",
    "ws-hero-overlay-opacity",
    "ws-hero-overlay-opacity-exact",
    "ws-section-button-text",
    "ws-section-button-url",
    "ws-section-image-upload",
    "ws-template-select",
    "ws-reusable-component-name",
    "ws-theme-body-font-size",
    "ws-theme-body-font-size-exact",
    "ws-theme-section-spacing",
    "ws-theme-section-spacing-exact",
    "ws-header-brand-text",
    "ws-footer-text",
    "ws-supabase-url",
    "ws-supabase-anon-key",
    "ws-rest-api-base-url",
    "ws-site-seo-title",
    "ws-site-seo-description",
    "ws-site-favicon-url",
    "ws-site-language",
    "ws-custom-font-upload"
  ];

  for (const id of controlIds) {
    assert.match(source, new RegExp('htmlFor="' + id + '"'), id + " must have a matching visible label");
    assert.match(source, new RegExp('id="' + id + '"'), id + " control must expose the matching id");
  }
});

test("exact numeric controls keep an editable draft and clamp only on commit", () => {
  for (const snippet of [
    "function BoundedNumberInput({ id, value, min, max, onCommit",
    "useEffect(() => setDraft(String(value)), [value])",
    "onChange={event => setDraft(event.target.value)}",
    "onBlur={commitDraft}",
    "normalizeBoundedIntegerDraft(draft, min, max)"
  ]) assert.ok(source.includes(snippet), "missing bounded numeric input behavior: " + snippet);
  for (const id of [
    "ws-section-padding-y-exact",
    "ws-section-corner-radius-exact",
    "ws-hero-overlay-opacity-exact",
    "ws-theme-body-font-size-exact",
    "ws-theme-section-spacing-exact"
  ]) {
    assert.ok(source.includes('BoundedNumberInput id="' + id + '"'), id + " must use the draft-safe numeric control");
  }
});

test("dynamic section item fields have unique, descriptive accessible names", () => {
  assert.match(source, /aria-label=\{\x60Item \$\{index \+ 1\} content\x60\}/);
  assert.match(source, /aria-label=\{\x60\$\{key\} theme color\x60\}/);
  assert.match(source, /aria-label="Hide this page from search engine indexing"/);
});

test("advanced code fields retain label, help and mobile keyboard protections", () => {
  for (const id of ["ws-custom-html", "ws-custom-css", "ws-custom-js", "ws-custom-react"]) {
    assert.match(source, new RegExp('htmlFor="' + id + '"'));
    assert.match(source, new RegExp('id="' + id + '" aria-describedby="ws-code-editor-help" spellCheck=\{false\}'));
  }
  assert.match(source, /autoCapitalize="off" autoCorrect="off"/);
});


test("page and section reordering use stable ids and accessible move controls", () => {
  assert.match(source, /application\/x-acu-page-id/);
  assert.match(source, /application\/x-acu-section-id/);
  assert.match(source, /findIndex\(page => page\.id === draggedPageId\)/);
  assert.match(source, /reorderSectionById\(activePage\.sections, draggedSectionId, targetIndex\)/);
  assert.match(source, /Move page up/);
  assert.match(source, /Move page down/);
  assert.match(source, /Move section up/);
  assert.match(source, /Move section down/);
  assert.match(source, /ws-page-reorder-help/);
  assert.match(source, /ws-section-reorder-help/);
  assert.match(source, /effectAllowed = "move"/);
});


test("keyboard and drag section reordering announce completion to assistive technology", () => {
  const moveSection = source.match(/const moveSection = \(index, direction\) => \{[\s\S]*?\n  \};/);
  assert.ok(moveSection, "section move handler must exist");
  assert.match(moveSection[0], /reorderSectionById\(activePage\.sections, movedSection\?\.id, target\)/);
  assert.match(moveSection[0], /updatePage\(activePage\.id, \{ sections: reordered\.sections \}\)/);
  assert.ok(moveSection[0].includes("setMessage(`${reordered.movedSection.title || reordered.movedSection.type} moved to position"));

  const dropSection = source.match(/const onSectionDrop = \(event, targetIndex\) => \{[\s\S]*?\n  \};/);
  assert.ok(dropSection, "section drop handler must exist");
  assert.match(dropSection[0], /reorderSectionById\(activePage\.sections, draggedSectionId, targetIndex\)/);
  assert.match(dropSection[0], /updatePage\(activePage\.id, \{ sections: reordered\.sections \}\)/);
  assert.ok(dropSection[0].includes("setMessage(`${reordered.movedSection.title || reordered.movedSection.type} moved to position"));
  assert.match(source, /message && <div role=\{messageSeverity === "error" \? "alert" : "status"\} aria-live=/);
});

test("Layers and Structure uses native keyboard navigation and supports multi-selection", () => {
  assert.match(source, /<section className="studio-layers-tree" aria-label="Website layers and structure"/);
  assert.match(source, /<ul aria-label="Website pages and sections"/);
  assert.doesNotMatch(source, /role="treeitem"|role="tree"/);
  assert.match(source, /aria-label=\{\x60Select \$\{section\.type\} section \$\{section\.title \|\| "Untitled"\} on \$\{page\.title\}\x60\}/);
  assert.match(source, /aria-pressed=\{activePage\?\.id === page\.id && selectedSectionIds\.includes\(section\.id\)\}/);
  assert.match(source, /const selectSectionInPage = \(pageId, sectionId, multiSelect = false\) =>/);
  assert.match(source, /const samePage = activePageId === pageId/);
  assert.match(source, /if \(multiSelect && samePage\)/);
  assert.match(source, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(source, /event\.code === "Space"/);
  assert.match(source, /Ctrl\/Cmd-click or press Ctrl\/Cmd\+Space/);
});

test("Website Studio keeps visible keyboard focus and usable mobile reorder targets", () => {
  assert.match(styles, /website-studio-workspace :is\(button, input, textarea, select, a, \[tabindex\]\):focus-visible/);
  assert.match(styles, /outline: 3px solid #55d9f4/);
  assert.match(styles, /@media \(max-width: 700px\)/);
  assert.match(styles, /studio-page-row > button,[\s\S]*?min-height: 44px !important/);
  assert.match(styles, /studio-section-row > button/);
  assert.match(styles, /touch-action: manipulation/);
});


test("Website Studio editor controls preserve minimum 44px mobile touch targets", () => {
  assert.match(source, /const buttonStyle = \{[\s\S]*?minHeight: 44/);
  assert.match(source, /\.website-studio-workspace \.studio-section-row button \{ min-width: 44px; \}/);
  assert.match(styles, /\.website-studio-workspace \.studio-page-row > button,[\s\S]*?\.website-studio-workspace \.studio-section-row > button \{[\s\S]*?min-height: 44px !important;/);
  assert.match(styles, /\.website-studio-workspace \.studio-page-row > button:first-child,[\s\S]*?\.website-studio-workspace \.studio-section-row > button:first-child \{[\s\S]*?flex-basis: 100%;/);
  assert.match(styles, /\.website-studio-workspace \.studio-page-row > button,[\s\S]*?\.website-studio-workspace \.studio-section-row > button \{[\s\S]*?touch-action: manipulation;/);
});
