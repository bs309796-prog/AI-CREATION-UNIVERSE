import test from "node:test";
import assert from "node:assert/strict";
import { REDUCED_MOTION_CSS } from "../src/studio/accessibility-css.js";

test("generated styles respect prefers-reduced-motion", () => {
  assert.match(REDUCED_MOTION_CSS, /prefers-reduced-motion:\s*reduce/);
  assert.match(REDUCED_MOTION_CSS, /animation-duration:\s*0\.01ms\s*!important/);
  assert.match(REDUCED_MOTION_CSS, /transition-duration:\s*0\.01ms\s*!important/);
  assert.match(REDUCED_MOTION_CSS, /scroll-behavior:\s*auto\s*!important/);
});
