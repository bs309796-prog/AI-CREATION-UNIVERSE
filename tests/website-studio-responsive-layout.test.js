import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

function mediaRule(maxWidth, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`@media\\s*\\(max-width:\\s*${maxWidth}px\\)\\s*\\{([\\s\\S]*?)\\n\\}`);
  const block = css.match(pattern)?.[1] || "";
  assert.ok(block, `Expected responsive media query at ${maxWidth}px`);
  assert.ok(block.includes(selector), `Expected ${selector} in ${maxWidth}px media query`);
  return block;
}

test("Website Studio switches editor columns to a single column at tablet widths", () => {
  const tablet = mediaRule(1000, ".website-studio-workspace .studio-columns");
  assert.match(tablet, /grid-template-columns:\s*minmax\(0,1fr\)!important/);
  assert.match(tablet, /\.website-studio-workspace \.studio-live-editor\{order:2\}/);
});

test("Website Studio panels and preview heading adapt at mobile widths", () => {
  const mobile = mediaRule(700, ".website-studio-workspace .studio-panel");
  assert.match(mobile, /\.website-studio-workspace \.studio-live-editor\{padding:14px!important\}/);
  assert.match(mobile, /\.website-studio-workspace \.ws-preview-heading\{align-items:flex-start!important\}/);
  assert.match(mobile, /\.website-studio-workspace\{padding:10px!important\}/);
});

test("very narrow phones reduce toolbar spacing and button sizing", () => {
  const narrow = mediaRule(420, ".website-studio-workspace .ws-studio-toolbar");
  assert.match(narrow, /gap:6px!important/);
  assert.match(narrow, /font-size:8px!important;padding:7px!important/);
});
