import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

test("Website Studio switches editor columns to one column at tablet widths", () => {
  assert.match(css, /@media\(max-width:1000px\)\{[^}]*\.website-studio-workspace \.studio-columns\{grid-template-columns:minmax\(0,1fr\)!important\}/);
  assert.match(css, /@media\(max-width:1000px\)\{[^}]*\.website-studio-workspace \.studio-live-editor\{order:2\}/);
});

test("Website Studio panels and preview heading adapt at mobile widths", () => {
  assert.match(css, /@media\(max-width:700px\)\{[^}]*\.website-studio-workspace\{padding:10px!important\}/);
  assert.match(css, /@media\(max-width:700px\)\{[^}]*\.website-studio-workspace \.studio-panel,\.website-studio-workspace \.studio-live-editor\{padding:14px!important\}/);
  assert.match(css, /@media\(max-width:700px\)\{[^}]*\.website-studio-workspace \.ws-preview-heading\{align-items:flex-start!important\}/);
});

test("very narrow phones reduce toolbar spacing and button sizing", () => {
  assert.match(css, /@media\(max-width:420px\)\{[^}]*\.website-studio-workspace \.ws-studio-toolbar\{gap:6px!important\}/);
  assert.match(css, /@media\(max-width:420px\)\{[^}]*\.website-studio-workspace \.ws-studio-toolbar button\{font-size:8px!important;padding:7px!important\}/);
});
