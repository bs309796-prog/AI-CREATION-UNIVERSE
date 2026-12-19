import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function functionBody(name, nextName) {
  const start = editor.indexOf(`const ${name} =`);
  assert.notEqual(start, -1, `${name} handler must exist`);
  const end = nextName ? editor.indexOf(`const ${nextName} =`, start + 1) : -1;
  return editor.slice(start, end < 0 ? editor.length : end);
}

test("Pages Manager creates pages with unique identity, portable slug and starter content", () => {
  const body = functionBody("addPage", "renamePage");
  assert.match(body, /website\.pages\.length\s*>=\s*8/);
  assert.match(body, /createUniquePageId\(website\.pages/);
  assert.match(body, /uniquePageSlug\(title, website\.pages\)/);
  assert.match(body, /sections:\s*\[/);
  assert.match(body, /setActivePageId\(page\.id\)/);
});

test("Pages Manager rename preserves Home route and regenerates other page slugs", () => {
  const body = functionBody("renamePage", "duplicatePage");
  assert.match(body, /window\.prompt/);
  assert.match(body, /!title\?\.trim\(\)/);
  assert.match(body, /pageId\s*===\s*website\.pages\[0\]\.id\s*\?\s*"index"\s*:\s*uniquePageSlug/);
});

test("Pages Manager duplicate creates independent page and section identities", () => {
  const body = functionBody("duplicatePage", "deletePage");
  assert.match(body, /website\.pages\.length\s*>=\s*8/);
  assert.match(body, /createUniquePageId\(website\.pages/);
  assert.match(body, /uniquePageSlug\(page\.title\s*\+\s*"-copy"/);
  assert.match(body, /createUniqueSectionId\(/);
  assert.match(body, /linkedComponentId:\s*""/);
  assert.match(body, /updateWebsite\(\{\s*pages:\s*\[\.\.\.website\.pages,\s*copy\]/);
});

test("Pages Manager delete protects the final page and requires destructive confirmation", () => {
  const body = functionBody("deletePage", "saveActiveSectionAsReusable");
  assert.match(body, /website\.pages\.length\s*<=\s*1/);
  assert.match(body, /window\.confirm/);
  assert.match(body, /filter\(p\s*=>\s*p\.id\s*!==\s*pageId\)/);
  assert.match(body, /setActivePageId\(pages\[0\]\.id\)/);
});

test("Pages Manager reorder preserves page objects and reserves index slug for first page", () => {
  const body = functionBody("movePage", "onPageDrop");
  assert.match(body, /target\s*<\s*0\s*\|\|\s*target\s*>=\s*website\.pages\.length/);
  assert.match(body, /\[pages\[index\],\s*pages\[target\]\]\s*=\s*\[pages\[target\],\s*pages\[index\]\]/);
  assert.match(body, /pages\[0\]\s*=\s*\{\s*\.\.\.pages\[0\],\s*slug:\s*"index"\s*\}/);
  assert.match(body, /setWebsite\(old\s*=>\s*\(\{\s*\.\.\.old,\s*pages\s*\}\)\)/);
});

test("Pages Manager exposes labelled actions and keyboard/touch reorder controls", () => {
  const managerStart = editor.indexOf('id="ws-pages-manager-heading"');
  const managerEnd = editor.indexOf('id="ws-page-reorder-help"', managerStart);
  assert.notEqual(managerStart, -1);
  assert.notEqual(managerEnd, -1);
  const manager = editor.slice(managerStart, managerEnd + 300);
  for (const action of ["Add Page", "Rename page", "Duplicate page", "Delete page", "Move page up", "Move page down"]) {
    assert.ok(manager.includes(action), `Pages Manager must expose ${action}`);
  }
  assert.match(manager, /aria-label=\{\`Move page \$\{page\.title\} up\`\}/);
  assert.match(manager, /aria-label=\{\`Move page \$\{page\.title\} down\`\}/);
});
