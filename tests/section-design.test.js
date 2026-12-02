import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSectionDesign } from "../src/studio/section-design.js";

test("section design keeps valid colors, alignment and visual controls", () => {
  assert.deepEqual(normalizeSectionDesign({
    backgroundColor: "#123abc", textColor: "#ABCDEF", textAlign: "left",
    paddingY: 88, cornerRadius: 18, shadow: "lifted"
  }), {
    backgroundColor: "#123abc", textColor: "#ABCDEF", textAlign: "left",
    paddingY: 88, cornerRadius: 18, shadow: "lifted"
  });
});

test("section design rejects unsafe colors and unsupported values", () => {
  assert.deepEqual(normalizeSectionDesign({
    backgroundColor: "url(javascript:alert(1))", textColor: "red",
    textAlign: "justify", shadow: "giant"
  }), {
    backgroundColor: "", textColor: "", textAlign: "center",
    paddingY: 65, cornerRadius: 0, shadow: "none"
  });
});

test("section vertical spacing and corner radius are clamped", () => {
  assert.equal(normalizeSectionDesign({ paddingY: -500 }).paddingY, 24);
  assert.equal(normalizeSectionDesign({ paddingY: 900 }).paddingY, 160);
  assert.equal(normalizeSectionDesign({ cornerRadius: -10 }).cornerRadius, 0);
  assert.equal(normalizeSectionDesign({ cornerRadius: 900 }).cornerRadius, 40);
  assert.equal(normalizeSectionDesign({ paddingY: "invalid", cornerRadius: "invalid" }).cornerRadius, 0);
});
