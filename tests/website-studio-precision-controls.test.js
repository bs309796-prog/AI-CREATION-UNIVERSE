import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("section spacing and corner radius expose exact bounded numeric controls", () => {
  assert.match(editor, /id="ws-section-padding-y-exact" type="number" min="24" max="160" step="1"/);
  assert.match(editor, /id="ws-section-corner-radius-exact" type="number" min="0" max="40" step="1"/);
  assert.match(editor, /Math\.min\(160, Math\.max\(24, Number\(e\.target\.value\)\)\)/);
  assert.match(editor, /Math\.min\(40, Math\.max\(0, Number\(e\.target\.value\)\)\)/);
});

test("hero overlay opacity exposes an exact bounded numeric control", () => {
  assert.match(editor, /id="ws-hero-overlay-opacity-exact" type="number" min="0" max="90" step="1"/);
  assert.match(editor, /Math\.min\(90, Math\.max\(0, Number\(e\.target\.value\)\)\)/);
});

test("global typography and section spacing expose exact numeric controls that update design tokens", () => {
  assert.match(editor, /id="ws-theme-body-font-size-exact" type="number" min="14" max="22" step="1"/);
  assert.match(editor, /bodySize: value/);
  assert.match(editor, /id="ws-theme-section-spacing-exact" type="number" min="32" max="100" step="1"/);
  assert.match(editor, /spacing: \{ \.\.\.website\.theme\.designTokens\?\.spacing, section: value \}/);
});

test("exact numeric controls are labelled and support mobile numeric keyboards", () => {
  for (const id of [
    "ws-section-padding-y-exact",
    "ws-section-corner-radius-exact",
    "ws-hero-overlay-opacity-exact",
    "ws-theme-body-font-size-exact",
    "ws-theme-section-spacing-exact"
  ]) {
    const index = editor.indexOf('id="' + id + '"');
    assert.notEqual(index, -1, id + " exists");
    const input = editor.slice(index, editor.indexOf("/>", index) + 2);
    assert.match(input, /aria-label=/, id + " has an accessible name");
    assert.match(input, /inputMode="numeric"/, id + " requests a numeric mobile keyboard");
  }
});
