import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

function mediaBlocks(width) {
  const pattern = new RegExp(`@media\\s*\\(max-width:\\s*${width}px\\)`, "g");
  const matches = [...css.matchAll(pattern)];
  const blocks = matches.map(match => {
    const start = match.index;
    const next = css.indexOf("@media", start + match[0].length);
    return css.slice(start, next < 0 ? css.length : next);
  }).filter(value => value.includes(".website-studio-workspace"));
  assert.ok(blocks.length, `Expected Website Studio responsive rules at ${width}px`);
  return blocks.join("\\n");
}

test("Website Studio switches editor columns to one column at tablet widths", () => {
  const tablet = mediaBlocks(1000);
  assert.match(tablet, /\.website-studio-workspace\s*\.studio-columns\s*\{[^}]*grid-template-columns:\s*minmax\(0,1fr\)!important/);
  assert.match(tablet, /\.website-studio-workspace\s*\.studio-live-editor\s*\{order:2\}/);
});

test("Website Studio panels and preview heading adapt at mobile widths", () => {
  const mobile = mediaBlocks(700);
  assert.match(mobile, /\.website-studio-workspace\s*\{\s*padding:\s*10px\s*!important/);
  assert.match(mobile, /\.website-studio-workspace\s*\.studio-panel,\.website-studio-workspace\s*\.studio-live-editor\s*\{padding:14px!important\}/);
  assert.match(mobile, /\.website-studio-workspace\s*\.ws-preview-heading\s*\{align-items:flex-start!important\}/);
});

test("very narrow phones reduce toolbar spacing and button sizing", () => {
  const narrow = mediaBlocks(420);
  assert.match(narrow, /\.website-studio-workspace\s*\.ws-studio-toolbar\s*\{gap:6px!important\}/);
  assert.match(narrow, /\.website-studio-workspace\s*\.ws-studio-toolbar button\s*\{font-size:8px!important;padding:7px!important\}/);
});
