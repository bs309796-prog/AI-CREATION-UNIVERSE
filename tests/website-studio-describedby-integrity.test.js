import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio aria-describedby references resolve to exactly one element ID", () => {
  const ids = [...source.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
  const describedByValues = [...source.matchAll(/aria-describedby=["']([^"']+)["']/g)]
    .map((match) => match[1]);

  assert.ok(describedByValues.length > 0, "expected described controls to expose help text");

  for (const value of describedByValues) {
    for (const id of value.trim().split(/\s+/).filter(Boolean)) {
      assert.equal(ids.filter((candidate) => candidate === id).length, 1,
        `aria-describedby target "${id}" must exist exactly once`);
    }
  }
});

test("Website Studio reorder and code-editor help targets remain present", () => {
  const ids = [...source.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
  for (const id of ["ws-page-reorder-help", "ws-section-reorder-help", "ws-code-editor-help"]) {
    assert.equal(ids.filter((candidate) => candidate === id).length, 1,
      `expected exactly one "${id}" help target`);
  }
});
