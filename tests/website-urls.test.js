import test from "node:test";
import assert from "node:assert/strict";
import { safePublishedUrl } from "../src/studio/website-urls.js";

test("published website URLs accept HTTPS origins only", () => {
  assert.equal(safePublishedUrl("https://example.com/path?q=1#top"), "https://example.com");
  assert.equal(safePublishedUrl("https://sub.example.com"), "https://sub.example.com");
});

test("published website URLs reject script, insecure, relative and credentialed URLs", () => {
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,hello",
    "http://example.com",
    "//evil.example",
    "/relative/path",
    "https://user:pass@example.com",
    "not a URL"
  ]) {
    assert.equal(safePublishedUrl(value), "", value);
  }
});

test("published website URL input is bounded and non-string values are rejected", () => {
  assert.equal(safePublishedUrl(null), "");
  assert.equal(safePublishedUrl(42), "");
  assert.equal(safePublishedUrl(""), "");
});
