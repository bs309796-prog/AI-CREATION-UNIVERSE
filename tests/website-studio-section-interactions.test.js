import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { safeLinkTarget } from "../src/studio/website-links.js";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const buildStart = editor.indexOf("function makePageHTML(");
const buildEnd = editor.indexOf("\nfunction ", buildStart + 1);
const build = editor.slice(buildStart, buildEnd);

test("section CTA renders only when button text exists and sanitizes its destination", () => {
  assert.match(build, /const button = section\.buttonText\s*\?/);
  assert.match(build, /safeLinkTarget\(section\.buttonUrl,\s*"#contact"\)/);
  assert.match(build, /escapeHTML\(section\.buttonText\)/);
  assert.match(build, /class="cta-button"/);
});

test("CTA controls edit button label and bound URL in the selected Website Studio section", () => {
  assert.match(editor, /id="ws-section-button-text"/);
  assert.match(editor, /updateSection\(activeSection\.id,\s*\{\s*buttonText:\s*e\.target\.value\s*\}\)/);
  assert.match(editor, /id="ws-section-button-url"/);
  assert.match(editor, /buttonUrl:\s*e\.target\.value\.slice\(0,\s*2048\)/);
});

test("safe link policy rejects executable and protocol-relative destinations", () => {
  assert.equal(safeLinkTarget("javascript:alert(1)", "#contact"), "#contact");
  assert.equal(safeLinkTarget("//attacker.example/path", "#contact"), "#contact");
  assert.equal(safeLinkTarget("https://example.com/join", "#contact"), "https://example.com/join");
  assert.equal(safeLinkTarget("#pricing", "#contact"), "#pricing");
});

test("contact form is disabled in preview and has required bounded fields", () => {
  assert.match(build, /section\.type === "contact" \|\| section\.type === "form"/);
  assert.match(build, /name="name" required maxlength="100"/);
  assert.match(build, /name="email" required type="email" maxlength="254"/);
  assert.match(build, /name="message" required maxlength="5000"/);
  assert.match(build, /isPreviewDocument \? "disabled" : ""/);
});

test("authentication section submit action is configured-only and reports status accessibly", () => {
  // action is assigned only inside the login/register section branch.
  assert.match(build, /if \(section\.type === "login" \|\| section\.type === "register"\)[\s\S]*?const action = section\.type;/);
  assert.match(build, /data-acu-auth-form="\$\{action\}"/);
  assert.match(build, /configured \? "" : "disabled"/);
  assert.match(build, /data-acu-auth-status role="status" aria-live="polite"/);
});
