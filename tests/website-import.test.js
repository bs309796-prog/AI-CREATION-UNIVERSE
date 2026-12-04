import test from "node:test";
import assert from "node:assert/strict";
import { resolveArchivePath, archiveImageMimeType, archiveEntrySize } from "../src/studio/website-import.js";

test("archive asset paths resolve relative to the imported HTML file", () => {
  assert.equal(resolveArchivePath("site/pages/index.html", "../images/hero.png"), "site/images/hero.png");
  assert.equal(resolveArchivePath("site/index.html", "assets/logo.webp?v=2"), "site/assets/logo.webp");
  assert.equal(resolveArchivePath("index.html", "./images/a.jpg#preview"), "images/a.jpg");
});

test("archive asset paths reject absolute URLs, encoded traversal and unsafe separators", () => {
  assert.equal(resolveArchivePath("site/index.html", "https://example.com/a.png"), "");
  assert.equal(resolveArchivePath("site/index.html", "/images/a.png"), "");
  assert.equal(resolveArchivePath("index.html", "../secret.png"), "");
  assert.equal(resolveArchivePath("site/index.html", "%2e%2e/%2e%2e/secret.png"), "");
  assert.equal(resolveArchivePath("site/index.html", "images\\\\a.png"), "");
  assert.equal(resolveArchivePath("site/index.html", "javascript:alert(1)"), "");
});

test("archive asset resolution rejects unsafe HTML entry base paths", () => {
  assert.equal(resolveArchivePath("../outside/index.html", "hero.png"), "");
  assert.equal(resolveArchivePath("site/../index.html", "hero.png"), "");
  assert.equal(resolveArchivePath("/site/index.html", "hero.png"), "");
  assert.equal(resolveArchivePath("C:/site/index.html", "hero.png"), "");
  assert.equal(resolveArchivePath("site\\\\pages/index.html", "hero.png"), "");
});

test("archive image MIME is derived only from supported safe raster extensions", () => {
  assert.equal(archiveImageMimeType("assets/photo.JPG"), "image/jpeg");
  assert.equal(archiveImageMimeType("assets/hero.webp"), "image/webp");
  assert.equal(archiveImageMimeType("assets/animation.gif"), "image/gif");
  assert.equal(archiveImageMimeType("assets/vector.svg"), "");
  assert.equal(archiveImageMimeType("assets/script.js"), "");
});

test("archive entry size reads the uncompressed size defensively", () => {
  assert.equal(archiveEntrySize({ _data: { uncompressedSize: 1234 } }), 1234);
  assert.equal(archiveEntrySize({ _data: { uncompressedSize: -1 } }), Infinity);
  assert.equal(archiveEntrySize({ _data: { uncompressedSize: "1234" } }), Infinity);
  assert.equal(archiveEntrySize({ _data: { uncompressedSize: Number.MAX_SAFE_INTEGER + 1 } }), Infinity);
  assert.equal(archiveEntrySize({}), Infinity);
});
