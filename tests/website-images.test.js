import test from "node:test";
import assert from "node:assert/strict";
import { safeImageSource } from "../src/studio/website-images.js";

test("Website Studio image validation allows HTTPS and bounded raster uploads", () => {
  assert.equal(safeImageSource("https://cdn.example.com/image.webp"), "https://cdn.example.com/image.webp");
  assert.equal(safeImageSource("data:image/png;base64,aGVsbG8="), "data:image/png;base64,aGVsbG8=");
});

test("Website Studio image validation rejects unsafe protocols and malformed URLs", () => {
  for (const value of [
    "http://cdn.example.com/image.webp",
    "//evil.example/image.webp",
    "javascript:alert(1)",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "https://user:pass@cdn.example.com/image.webp",
    "https://",
    "/assets/image.webp",
    "not a URL",
    null,
    42
  ]) assert.equal(safeImageSource(value), "");
});

test("Website Studio image validation rejects malformed base64 padding", () => {
  for (const payload of ["A===", "AA=A", "AAAA====", "abcde", "AA==AAAA", "AB==", "AAB="]) {
    assert.equal(safeImageSource(`data:image/png;base64,${payload}`), "", payload);
  }
  assert.equal(safeImageSource("data:image/png;base64,aGVsbG8="), "data:image/png;base64,aGVsbG8=");
  assert.equal(safeImageSource("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
});

test("Website Studio image validation rejects oversized values and control characters", () => {
  assert.equal(safeImageSource("https://cdn.example.com/" + "a".repeat(2050)), "");
  assert.equal(safeImageSource("data:image/png;base64," + "A".repeat(1_000_001)), "");
  assert.equal(safeImageSource("https://cdn.example.com/\nimage.webp"), "");
});
