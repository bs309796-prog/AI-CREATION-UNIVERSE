import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createUniqueSectionId, updateWebsiteLinkedComponent } from "../src/studio/reusable-component-links.js";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function functionBody(name, nextName) {
  const start = editor.indexOf(`const ${name} =`);
  assert.notEqual(start, -1, `${name} handler must exist`);
  const end = nextName ? editor.indexOf(`const ${nextName} =`, start + 1) : -1;
  return editor.slice(start, end < 0 ? editor.length : end);
}

test("section ID generation resolves collisions without changing existing identities", () => {
  const sections = [{ id: "section-a" }, { id: "section-a-2" }];
  assert.equal(createUniqueSectionId(sections, "section-a"), "section-a-3");
  assert.equal(createUniqueSectionId(sections, "new-section"), "new-section");
  assert.throws(() => createUniqueSectionId(sections, "../unsafe"), /safe section ID/);
  assert.deepEqual(sections.map(section => section.id), ["section-a", "section-a-2"]);
});

test("editing linked sections preserves every instance ID and its original link identity", () => {
  const website = {
    pages: [{
      id: "page-a",
      sections: [
        { id: "instance-a", title: "Before A", linkedComponentId: "component-a" },
        { id: "instance-b", title: "Before B", linkedComponentId: "component-a" }
      ]
    }],
    reusableComponents: [{
      id: "component-a",
      section: { id: "template-a", title: "Template before" }
    }]
  };
  const updated = updateWebsiteLinkedComponent(website, "page-a", "instance-a", {
    id: "attempted-id-change",
    linkedComponentId: "attempted-link-change",
    title: "Synchronized title"
  });
  assert.deepEqual(updated.pages[0].sections.map(section => section.id), ["instance-a", "instance-b"]);
  assert.deepEqual(updated.pages[0].sections.map(section => section.linkedComponentId), ["component-a", "component-a"]);
  assert.deepEqual(updated.pages[0].sections.map(section => section.title), ["Synchronized title", "Synchronized title"]);
  assert.equal(updated.reusableComponents[0].section.id, "template-a");
  assert.equal(updated.reusableComponents[0].section.title, "Synchronized title");
  assert.equal(Object.hasOwn(updated.reusableComponents[0].section, "linkedComponentId"), false);
  assert.equal(website.pages[0].sections[0].title, "Before A");
});

test("reordering sections swaps existing section objects and leaves active identity untouched", () => {
  const body = functionBody("moveSection", "onSectionDrop");
  assert.match(body, /const sections = \[\.\.\.activePage\.sections\]/);
  assert.match(body, /const movedSection = sections\[index\]/);
  assert.match(body, /\[sections\[index\],\s*sections\[target\]\]\s*=\s*\[sections\[target\],\s*sections\[index\]\]/);
  assert.match(body, /updatePage\(activePage\.id,\s*\{\s*sections\s*\}\)/);
  assert.doesNotMatch(body, /setActiveSectionId\s*\(/);
  assert.doesNotMatch(body, /createUniqueSectionId\s*\(/);
});

test("duplicating a section allocates a distinct ID and makes the duplicate independent", () => {
  const body = functionBody("duplicateSection", "movePage");
  assert.match(body, /id:\s*createUniqueSectionId\(activePage\.sections,\s*makeId\(\)\)/);
  assert.match(body, /linkedComponentId:\s*""/);
  assert.match(body, /items:\s*Array\.isArray\(source\.items\)\s*\?\s*\[\.\.\.source\.items\]/);
  assert.match(body, /setActiveSectionId\(duplicate\.id\)/);
  assert.match(body, /setSelectedSectionIds\(\[duplicate\.id\]\)/);
});
