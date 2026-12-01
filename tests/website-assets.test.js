import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWebsiteAssetPath, normalizeWebsiteAssets } from "../src/studio/website-assets.js";

test("asset paths preserve safe relative folder names for HTML and ZIP exports", () => {
  assert.equal(normalizeWebsiteAssetPath("./assets/team photo.jpg"), "assets/team photo.jpg");
  assert.equal(normalizeWebsiteAssetPath("images/logo.webp"), "images/logo.webp");
  assert.equal(normalizeWebsiteAssetPath("assets\\\\photo.png"), "assets/photo.png");
});

test("asset paths reject traversal, absolute paths, URLs, query strings and unsupported extensions", () => {
  for (const value of ["../secret.png", "assets/../../secret.png", "/assets/photo.png", "https://example.com/photo.png", "data:image/png;base64,AA==", "photo.svg", "photo.png?v=2"]) {
    assert.equal(normalizeWebsiteAssetPath(value), "", value);
  }
});

test("asset normalization accepts only bounded image data and deduplicates paths", () => {
  const normalized = normalizeWebsiteAssets([
    { path: "./assets/photo.png", dataUrl: "data:image/png;base64,AA==" },
    { path: "assets/photo.png", dataUrl: "data:image/webp;base64,AQ==" },
    { path: "../escape.png", dataUrl: "data:image/png;base64,AA==" },
    { path: "script.js", dataUrl: "data:text/javascript;base64,AA==" }
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].path, "assets/photo.png");
  assert.equal(normalized[0].dataUrl, "data:image/webp;base64,AQ==");
});

test("asset normalization enforces the shared 900 KB project budget", () => {
  const payload = "A".repeat(400000);
  const normalized = normalizeWebsiteAssets([
    { path: "one.png", dataUrl: "data:image/png;base64," + payload },
    { path: "two.png", dataUrl: "data:image/png;base64," + payload },
    { path: "three.png", dataUrl: "data:image/png;base64,AA==" }
  ]);
  assert.equal(normalized.length, 2);
  assert.ok(normalized.reduce((sum, item) => sum + item.dataUrl.length, 0) <= 900000);
});
