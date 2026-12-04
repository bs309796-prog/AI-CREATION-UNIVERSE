import test from "node:test";
import assert from "node:assert/strict";
import { CONTACT_SUBMIT_URL, getContactSubmitUrl, safeLinkTarget } from "../src/studio/website-links.js";

test("safe CTA links allow supported destinations", () => {
  assert.equal(safeLinkTarget("https://example.com/path"), "https://example.com/path");
  assert.equal(safeLinkTarget("mailto:hello@example.com"), "mailto:hello@example.com");
  assert.equal(safeLinkTarget("tel:+1 555 123 4567"), "tel:+1 555 123 4567");
  assert.equal(safeLinkTarget("#contact"), "#contact");
  assert.equal(safeLinkTarget("./about.html"), "./about.html");
  assert.equal(safeLinkTarget("/about.html"), "/about.html");
});

test("safe CTA links reject script and traversal destinations", () => {
  assert.equal(safeLinkTarget("javascript:alert(1)"), "#contact");
  assert.equal(safeLinkTarget("data:text/html,hello"), "#contact");
  assert.equal(safeLinkTarget("//evil.example/path"), "#contact");
  assert.equal(safeLinkTarget("../private.html"), "#contact");
  assert.equal(safeLinkTarget("https://example.com/unsafe path"), "#contact");
});

test("safe CTA links reject credentialed or malformed HTTPS URLs", () => {
  for (const value of [
    "https://user@example.com/path",
    "https://user:password@example.com/path",
    "https://:password@example.com/path",
    "https:\\\\evil.example/path",
    "https://example.com\\\\@evil.example/path"
  ]) {
    assert.equal(safeLinkTarget(value), "#contact", value);
  }
  assert.equal(safeLinkTarget("https://example.com/path"), "https://example.com/path");
});

test("safe CTA links use the requested fallback for empty or invalid values", () => {
  assert.equal(safeLinkTarget("", ""), "");
  assert.equal(safeLinkTarget("javascript:alert(1)", "/"), "/");
});

test("contact forms use the matching Pages Preview or local API origin and Production for exported files", () => {
  assert.equal(CONTACT_SUBMIT_URL, "https://ai-creation-universe.pages.dev/api/contact-submit");
  assert.equal(getContactSubmitUrl("https://ai-creation-universe.pages.dev"), CONTACT_SUBMIT_URL);
  assert.equal(
    getContactSubmitUrl("https://website-studio-generation-qu.ai-creation-universe.pages.dev"),
    "https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/contact-submit"
  );
  assert.equal(
    getContactSubmitUrl("https://9acd93b1.ai-creation-universe.pages.dev"),
    "https://9acd93b1.ai-creation-universe.pages.dev/api/contact-submit"
  );
  assert.equal(getContactSubmitUrl("http://localhost:5173"), "http://localhost:5173/api/contact-submit");
  assert.equal(getContactSubmitUrl("http://127.0.0.1:8788"), "http://127.0.0.1:8788/api/contact-submit");
  assert.equal(getContactSubmitUrl("https://studio.example.com"), CONTACT_SUBMIT_URL);
  assert.equal(getContactSubmitUrl(""), CONTACT_SUBMIT_URL);
});
