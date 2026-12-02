import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSectionDesign } from "../src/studio/section-design.js";

test("section design keeps valid color and alignment controls", () => {
  assert.deepEqual(normalizeSectionDesign({ backgroundColor: "#123abc", textColor: "#ABCDEF", textAlign: "left", paddingY: 88 }), {
    backgroundColor: "#123abc", textColor: "#ABCDEF", textAlign: "left", paddingY: 88
  });
});

test("section design rejects unsafe colors and unsupported alignment values", () => {
  assert.deepEqual(normalizeSectionDesign({ backgroundColor: "url(javascript:alert(1))", textColor: "red", textAlign: "justify" }), {
    backgroundColor: "", textColor: "", textAlign: "center", paddingY: 65
  });
});

test("section vertical spacing is clamped to the supported range", () => {
  assert.equal(normalizeSectionDesign({ paddingY: -500 }).paddingY, 24);
  assert.equal(normalizeSectionDesign({ paddingY: 900 }).paddingY, 160);
  assert.equal(normalizeSectionDesign({ paddingY: "invalid" }).paddingY, 65);
});
