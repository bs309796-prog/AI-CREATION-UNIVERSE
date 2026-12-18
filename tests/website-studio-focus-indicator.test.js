import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const websiteStudio = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const generatedSiteAccessibility = readFileSync(new URL("../src/studio/accessibility-css.js", import.meta.url), "utf8");

test("Website Studio workspace exposes a high-contrast visible keyboard focus indicator", () => {
  const rule = websiteStudio.match(/\.website-studio-workspace :is\(([^}]+)\):focus-visible\s*\{([^}]+)\}/);
  assert.ok(rule, "workspace :focus-visible rule must remain present");
  const selector = rule[1];
  const declarations = rule[2];
  for (const requiredSelector of [
    "button",
    "a[href]",
    'input:not([type="hidden"])',
    "select",
    "textarea",
    "summary",
    "audio[controls]",
    "video[controls]",
    '[contenteditable="true"]',
    '[role="button"]',
    '[role="tab"]',
    "[tabindex]",
  ]) {
    assert.ok(selector.includes(requiredSelector), `workspace focus selector must include ${requiredSelector}`);
  }
  assert.match(declarations, /outline:\s*3px\s+solid\s+#facc15\s*!important/i);
  assert.match(declarations, /outline-offset:\s*3px\s*!important/i);
  assert.match(declarations, /scroll-margin:\s*8px/i);
});

test("generated websites keep a visible keyboard focus indicator", () => {
  const rule = generatedSiteAccessibility.match(/KEYBOARD_FOCUS_CSS\s*=\s*`([^\x60]+)`/);
  assert.ok(rule, "generated-site keyboard focus CSS must remain exported");
  assert.match(rule[1], /:focus-visible\s*\{/);
  assert.match(rule[1], /outline:\s*3px\s+solid\s+#0b63ce\s*!important/i);
  assert.match(rule[1], /outline-offset:\s*3px\s*!important/i);
  assert.match(rule[1], /scroll-margin:\s*8px/i);
});

test("Website Studio injects keyboard focus CSS into generated Preview, publish and export HTML", () => {
  assert.match(
    websiteStudio,
    /\$\{customCSS\}\s*\$\{REDUCED_MOTION_CSS\}\s*\$\{KEYBOARD_FOCUS_CSS\}\s*<\/style>/,
    "generated page styles must append the shared keyboard focus rule after user CSS"
  );
});
