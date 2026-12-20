import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function between(startText, endText) {
  const start = editor.indexOf(startText);
  assert.notEqual(start, -1, `Missing source marker: ${startText}`);
  const end = editor.indexOf(endText, start + startText.length);
  assert.notEqual(end, -1, `Missing source marker: ${endText}`);
  return editor.slice(start, end);
}

test("global header brand text is editable and updates shared website header state", () => {
  const panel = between('<h4>Header Settings</h4>', '<hr />\n            <h4>Footer Settings</h4>');
  assert.match(panel, /id="ws-header-brand-text"/);
  assert.match(panel, /updateWebsite\(\{\s*header:\s*\{\s*\.\.\.\(website\.header\s*\|\|\s*\{\}\),\s*brandText:/);
});

test("global header visibility controls persist independently in shared header state", () => {
  const panel = between('<h4>Header Settings</h4>', '<hr />\n            <h4>Footer Settings</h4>');
  assert.match(panel, /website\.header\?\.showBrand !== false/);
  assert.match(panel, /showBrand:\s*e\.target\.checked/);
  assert.match(panel, /website\.header\?\.showNavigation !== false/);
  assert.match(panel, /showNavigation:\s*e\.target\.checked/);
  assert.match(panel, /website\.header\?\.sticky === true/);
  assert.match(panel, /sticky:\s*e\.target\.checked/);
});

test("global footer text and visibility controls update shared footer state", () => {
  const panel = between('<h4>Footer Settings</h4>', '<hr />\n          </div>');
  assert.match(panel, /id="ws-footer-text"/);
  assert.match(panel, /website\.footer\?\.text/);
  assert.match(panel, /text:\s*e\.target\.value/);
  assert.match(panel, /website\.footer\?\.show !== false/);
  assert.match(panel, /show:\s*e\.target\.checked/);
});

test("exported pages derive navigation from the complete shared page list", () => {
  const build = between('function makePageHTML(', '\nfunction ');
  assert.match(build, /website\.pages\.map\(p\s*=>/);
  assert.match(build, /header\.showNavigation === false\s*\?\s*""/);
  assert.match(build, /header\.brandText\s*\|\|\s*website\.name/);
  assert.match(build, /header\.showBrand === false/);
});

test("global sticky header setting is reflected in generated page markup", () => {
  const build = between('function makePageHTML(', '\nfunction ');
  assert.match(build, /header\.sticky === true\s*\?\s*"position:sticky;top:0;z-index:20;"/);
});

test("global footer setting is shared across generated pages and respects explicit footer sections", () => {
  const build = between('function makePageHTML(', '\nfunction ');
  assert.match(build, /footer\.show === false\s*\|\|\s*page\.sections\.some\(section\s*=>\s*section\.type === "footer"\)/);
  assert.match(build, /footer\.text\s*\|\|\s*`© \$\{website\.name\}\. All rights reserved\.`/);
});

test("interactive editor preview applies shared header settings on every page view", () => {
  const preview = between('const previewPage = (page) => {', '\n  const inputStyle =');
  assert.match(preview, /website\.header\?\.showBrand !== false/);
  assert.match(preview, /website\.header\?\.showNavigation !== false/);
  assert.match(preview, /website\.header\?\.sticky/);
  assert.match(preview, /website\.pages\.map\(p\s*=>/);
});

test("interactive editor preview applies shared footer settings and suppresses duplicate footer", () => {
  const preview = between('const previewPage = (page) => {', '\n  const inputStyle =');
  assert.match(preview, /website\.footer\?\.show !== false/);
  assert.match(preview, /!page\.sections\.some\(section\s*=>\s*section\.type === "footer"\)/);
  assert.match(preview, /website\.footer\?\.text/);
});
