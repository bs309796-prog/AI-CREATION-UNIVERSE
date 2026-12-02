import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWebsiteLanguage, WEBSITE_LANGUAGES } from "../src/studio/website-language.js";

test("supports a broad set of international website languages", () => {
  assert.ok(WEBSITE_LANGUAGES.length >= 15);
  assert.equal(normalizeWebsiteLanguage("hi-IN"), "hi-IN");
  assert.equal(normalizeWebsiteLanguage("ja"), "ja");
  assert.equal(normalizeWebsiteLanguage("zh-CN"), "zh-CN");
});

test("normalizes unsupported language tags to a safe fallback", () => {
  assert.equal(normalizeWebsiteLanguage("xx-INVALID"), "en");
  assert.equal(normalizeWebsiteLanguage("xx-INVALID", "fr"), "fr");
  assert.equal(normalizeWebsiteLanguage("xx-INVALID", "not-supported"), "en");
});
