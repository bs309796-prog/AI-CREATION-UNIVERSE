import test from "node:test";
import assert from "node:assert/strict";
import { reorderSectionById } from "../src/studio/section-reorder.js";

const fixture = () => [
  { id: "hero", title: "Hero", content: "Hero content", items: ["A", "B"] },
  { id: "features", title: "Features", content: "Features content", items: ["C", "D"] },
  { id: "contact", title: "Contact", content: "Contact content", items: ["E"] }
];

test("drag reorder moves the exact section object without losing or overwriting content", () => {
  const sections = fixture();
  const beforeById = new Map(sections.map(section => [section.id, section]));
  const result = reorderSectionById(sections, "hero", 2);
  assert.deepEqual(result.sections.map(section => section.id), ["features", "contact", "hero"]);
  assert.equal(result.sections.length, sections.length);
  assert.equal(result.movedSection, beforeById.get("hero"));
  for (const section of result.sections) {
    assert.equal(section, beforeById.get(section.id));
    assert.equal(section.content, beforeById.get(section.id).content);
    assert.deepEqual(section.items, beforeById.get(section.id).items);
  }
  assert.deepEqual(sections.map(section => section.id), ["hero", "features", "contact"]);
});

test("drag reorder supports the opposite direction and preserves every section ID exactly once", () => {
  const sections = fixture();
  const result = reorderSectionById(sections, "contact", 0);
  assert.deepEqual(result.sections.map(section => section.id), ["contact", "hero", "features"]);
  assert.equal(new Set(result.sections.map(section => section.id)).size, sections.length);
  assert.deepEqual(result.sections.map(section => section.title), ["Contact", "Hero", "Features"]);
});

test("invalid, missing, same-index and out-of-range drops are no-ops that preserve the original array", () => {
  const sections = fixture();
  for (const [id, target] of [
    ["missing", 1],
    ["hero", 0],
    ["hero", -1],
    ["hero", 3],
    ["hero", 1.5],
    ["", 1]
  ]) {
    const result = reorderSectionById(sections, id, target);
    assert.equal(result.sections, sections);
    assert.equal(result.movedSection, null);
    assert.deepEqual(result.sections.map(section => section.id), ["hero", "features", "contact"]);
  }
});

test("reorder helper never mutates the input array or its section records", () => {
  const sections = fixture();
  const snapshot = structuredClone(sections);
  reorderSectionById(sections, "features", 0);
  assert.deepEqual(sections, snapshot);
});
