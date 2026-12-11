import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("section spacing and corner radius use exact bounded numeric controls", () => {
  assert.match(editor, /BoundedNumberInput id="ws-section-padding-y-exact" min=\{24\} max=\{160\}/);
  assert.match(editor, /BoundedNumberInput id="ws-section-corner-radius-exact" min=\{0\} max=\{40\}/);
  assert.match(editor, /onCommit=\{value => updateSection\(activeSection\.id, \{ paddingY: value \}\)\}/);
  assert.match(editor, /onCommit=\{value => updateSection\(activeSection\.id, \{ cornerRadius: value \}\)\}/);
});

test("hero overlay opacity uses an exact bounded numeric control", () => {
  assert.match(editor, /BoundedNumberInput id="ws-hero-overlay-opacity-exact" min=\{0\} max=\{90\}/);
  assert.match(editor, /heroOverlayOpacity: value/);
});

test("global typography and section spacing update their design tokens", () => {
  assert.match(editor, /BoundedNumberInput id="ws-theme-body-font-size-exact" min=\{14\} max=\{22\}/);
  assert.match(editor, /bodySize: value/);
  assert.match(editor, /BoundedNumberInput id="ws-theme-section-spacing-exact" min=\{32\} max=\{100\}/);
  assert.match(editor, /spacing: \{ \.\.\.website\.theme\.designTokens\?\.spacing, section: value \}/);
});

test("bounded numeric controls expose accessible numeric keyboard input", () => {
  assert.match(editor, /function BoundedNumberInput\(\{ id, value, min, max, onCommit/);
  assert.match(editor, /inputMode="numeric"/);
  assert.match(editor, /aria-label=\{ariaLabel\}/);
  for (const id of [
    "ws-section-padding-y-exact",
    "ws-section-corner-radius-exact",
    "ws-hero-overlay-opacity-exact",
    "ws-theme-body-font-size-exact",
    "ws-theme-section-spacing-exact"
  ]) assert.ok(editor.includes('BoundedNumberInput id="' + id + '"'), id + " uses shared accessible input");
});


test("bounded numeric editor commits through the shared tested clamp helper", () => {
  assert.match(editor, /normalizeBoundedIntegerDraft\(draft, min, max\)/);
  assert.match(editor, /if \(nextValue === null\) \{[\s\S]*?setDraft\(String\(value\)\)/);
  assert.match(editor, /if \(nextValue !== value\) onCommit\(nextValue\)/);
});
