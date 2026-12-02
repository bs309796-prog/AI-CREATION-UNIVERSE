import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSectionDesign } from "../src/studio/section-design.js";

test("section design keeps valid colors, alignment and visual controls", () => {
  assert.deepEqual(normalizeSectionDesign({
    backgroundColor: "#123abc", textColor: "#ABCDEF", textAlign: "left",
    paddingY: 88, cornerRadius: 18, shadow: "lifted", heroOverlayOpacity: 74, heroBackgroundPosition: "right top"
  }), {
    backgroundColor: "#123abc", textColor: "#ABCDEF", textAlign: "left",
    paddingY: 88, cornerRadius: 18, shadow: "lifted", heroOverlayOpacity: 74, heroBackgroundPosition: "right top"
  });
});

test("section design rejects unsafe colors and unsupported values", () => {
  assert.deepEqual(normalizeSectionDesign({
    backgroundColor: "url(javascript:alert(1))", textColor: "red",
    textAlign: "justify", shadow: "giant"
  }), {
    backgroundColor: "", textColor: "", textAlign: "center",
    paddingY: 65, cornerRadius: 0, shadow: "none", heroOverlayOpacity: 62, heroBackgroundPosition: "center"
  });
});

test("section vertical spacing and corner radius are clamped", () => {
  assert.equal(normalizeSectionDesign({ paddingY: -500 }).paddingY, 24);
  assert.equal(normalizeSectionDesign({ paddingY: 900 }).paddingY, 160);
  assert.equal(normalizeSectionDesign({ cornerRadius: -10 }).cornerRadius, 0);
  assert.equal(normalizeSectionDesign({ cornerRadius: 900 }).cornerRadius, 40);
  assert.equal(normalizeSectionDesign({ paddingY: "invalid", cornerRadius: "invalid" }).cornerRadius, 0);
});

test("hero overlay opacity is clamped and background position is allowlisted", () => {
  assert.equal(normalizeSectionDesign({ heroOverlayOpacity: -20 }).heroOverlayOpacity, 0);
  assert.equal(normalizeSectionDesign({ heroOverlayOpacity: 140 }).heroOverlayOpacity, 90);
  assert.equal(normalizeSectionDesign({ heroOverlayOpacity: "bad" }).heroOverlayOpacity, 62);
  assert.equal(normalizeSectionDesign({ heroBackgroundPosition: "right bottom" }).heroBackgroundPosition, "right bottom");
  assert.equal(normalizeSectionDesign({ heroBackgroundPosition: "expression(alert(1))" }).heroBackgroundPosition, "center");
});
