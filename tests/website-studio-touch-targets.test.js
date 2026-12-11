import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

test("Website Studio toolbar controls meet 44px mobile touch target height", () => {
  assert.match(css, /@media \(max-width: 700px\) \{\s*\.website-studio-workspace \.ws-studio-toolbar button \{\s*min-height: 44px !important;\s*touch-action: manipulation;/);
});

test("Layers and Structure page/section controls retain 44px mobile touch targets", () => {
  assert.match(css, /\.website-studio-workspace \.studio-page-row > button,\s*\.website-studio-workspace \.studio-section-row > button \{\s*min-height: 44px !important;\s*touch-action: manipulation;/);
});

test("mobile toolbar touch sizing does not override the desktop toolbar rule", () => {
  assert.match(css, /\.website-studio-workspace \.ws-studio-toolbar button\{min-height:36px!important/);
  assert.match(css, /@media \(max-width: 700px\) \{\s*\.website-studio-workspace \.ws-studio-toolbar button \{\s*min-height: 44px !important;/);
});
