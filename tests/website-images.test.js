import test from "node:test";
import assert from "node:assert/strict";
import { safeImageSource, detectRasterImageMime, validateImageUploadFile, getScaledImageDimensions } from "../src/studio/website-images.js";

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

test("Website Studio image validation rejects oversized values and control characters", () => {
  assert.equal(safeImageSource("https://cdn.example.com/" + "a".repeat(2050)), "");
  assert.equal(safeImageSource("data:image/png;base64," + "A".repeat(1_000_001)), "");
  assert.equal(safeImageSource("https://cdn.example.com/\nimage.webp"), "");
});


test("raster image upload validation enforces allowed MIME types, positive size and byte limits", async () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const png = new Blob([pngBytes], { type: "image/png" });
  assert.deepEqual(await validateImageUploadFile(png, { allowedTypes: ["image/png"], maxBytes: 12 }), {
    valid: true, reason: "", detectedType: "image/png"
  });
  assert.deepEqual(await validateImageUploadFile(new Blob([pngBytes], { type: "image/svg+xml" })), {
    valid: false, reason: "mime"
  });
  assert.equal((await validateImageUploadFile(new Blob([], { type: "image/png" }))).reason, "empty");
  assert.equal((await validateImageUploadFile(new Blob([pngBytes], { type: "image/png" }), { maxBytes: 11 })).reason, "size");
  assert.equal((await validateImageUploadFile(null)).reason, "missing");
});

test("raster image upload validation rejects MIME spoofing and unsupported byte signatures", async () => {
  const gifBytes = new TextEncoder().encode("GIF89a");
  const spoofedPng = new Blob([gifBytes], { type: "image/png" });
  assert.equal((await validateImageUploadFile(spoofedPng)).reason, "signature");
  const fakeSvg = new Blob([new TextEncoder().encode("<svg onload='alert(1)'></svg>")], { type: "image/png" });
  assert.equal((await validateImageUploadFile(fakeSvg)).reason, "signature");
  assert.equal(detectRasterImageMime(gifBytes), "image/gif");
  assert.equal(detectRasterImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectRasterImageMime(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "image/webp");
});


test("responsive image scaling preserves aspect ratio, never upscales and respects size variants", () => {
  assert.deepEqual(getScaledImageDimensions(4000, 2000, 1400), { width: 1400, height: 700 });
  assert.deepEqual(getScaledImageDimensions(2000, 4000, 1400), { width: 700, height: 1400 });
  assert.deepEqual(getScaledImageDimensions(640, 480, 1400), { width: 640, height: 480 });
  assert.deepEqual(getScaledImageDimensions(4000, 2000, 1000), { width: 1000, height: 500 });
  assert.deepEqual(getScaledImageDimensions(4000, 2000, 400), { width: 400, height: 200 });
  assert.equal(getScaledImageDimensions(0, 2000, 1400), null);
  assert.equal(getScaledImageDimensions(4000, Number.NaN, 1400), null);
  assert.equal(getScaledImageDimensions(4000, 2000, 0), null);
});


test("icon upload byte cap rejects files above the configured 120 KiB limit", async () => {
  const bytes = new Uint8Array(120 * 1024 + 1);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const file = new Blob([bytes], { type: "image/png" });
  assert.equal((await validateImageUploadFile(file, {
    allowedTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
    maxBytes: 120 * 1024
  })).reason, "size");
});
