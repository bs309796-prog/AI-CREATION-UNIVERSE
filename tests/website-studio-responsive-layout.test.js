import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

function mediaBlock(width) {
  const start = css.search(new RegExp(`@media\\s*\\(max-width:\\s*${width}px\\)`));
  assert.notEqual(start, -1, `Expected a ${width}px responsive media query`);
  const next = css.indexOf("@media", start + 6);
  return css.slice(start, next < 0 ? css.length : next);
}

test("Website Studio switches editor columns to one column at tablet widths", () => {
  const tablet = mediaBlock(1000);
  assert.match(tablet, /\.website-studio-workspace\s*\.studio-columns\s*\{[^}]*grid-template-columns:\s*minmax\(0,1fr\)!important/);
  assert.match(tablet, /\.website-studio-workspace\s*\.studio-live-editor\s*\{order:2\}/);
});

test("Website Studio panels and preview heading adapt at mobile widths", () => {
  const mobile = mediaBlock(700);
  assert.match(mobile, /\.website-studio-workspace\s*\{padding:10px!important\}/);
  assert.match(mobile, /\.website-studio-workspace\s*\.studio-panel,\.website-studio-workspace\s*\.studio-live-editor\s*\{padding:14px!important\}/);
  assert.match(mobile, /\.website-studio-workspace\s*\.ws-preview-heading\s*\{align-items:flex-start!important\}/);
});

test("very narrow phones reduce toolbar spacing and button sizing", () => {
  const narrow = mediaBlock(420);
  assert.match(narrow, /\.website-studio-workspace\s*\.ws-studio-toolbar\s*\{gap:6px!important\}/);
  assert.match(narrow, /\.website-studio-workspace\s*\.ws-studio-toolbar button\s*\{font-size:8px!important;padding:7px!important\}/);
});
