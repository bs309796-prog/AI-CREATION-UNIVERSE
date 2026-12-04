import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeMediaAsset,
  addMediaAsset,
  updateMediaAsset,
  removeMediaAsset,
  searchMediaAssets,
  listMediaFolders
} from "../src/studio/media-library.js";

const image = (id, name, folder = "Unsorted", extra = {}) => ({
  id, name, type: "image", source: "https://cdn.example.test/" + id + ".webp", folder, alt: name, ...extra
});

test("normalizes media metadata and rejects unsafe or incomplete records", () => {
  assert.deepEqual(normalizeMediaAsset(image("hero", " Hero ", " Brand ")), {
    id: "hero", name: "Hero", type: "image", source: "https://cdn.example.test/hero.webp",
    folder: "Brand", alt: "Hero"
  });
  assert.equal(normalizeMediaAsset({ ...image("bad", "Bad"), source: "x".repeat(1_000_001) }), null);
  assert.equal(normalizeMediaAsset({ ...image("", "No ID") }), null);
  assert.equal(normalizeMediaAsset({ ...image("bad-type", "Bad"), type: "script" }), null);
});

test("adds assets once and preserves existing library on invalid or duplicate input", () => {
  const first = addMediaAsset([], image("one", "One"));
  assert.equal(first.added, true);
  assert.equal(first.assets.length, 1);
  assert.equal(addMediaAsset(first.assets, image("one", "Duplicate")).added, false);
  assert.equal(addMediaAsset(first.assets, { id: "bad" }).assets, first.assets);
});

test("renames, moves and edits alt text without changing stable identity", () => {
  const assets = [image("one", "One")];
  const updated = updateMediaAsset(assets, "one", { name: "New name", folder: "Campaigns", alt: "Campaign hero" });
  assert.equal(updated[0].id, "one");
  assert.equal(updated[0].name, "New name");
  assert.equal(updated[0].folder, "Campaigns");
  assert.equal(updated[0].alt, "Campaign hero");
  assert.equal(updateMediaAsset(assets, "missing", { name: "Nope" }), assets);
});

test("search filters by text, type and folder and lists stable folder names", () => {
  const assets = [image("one", "Hero Banner", "Brand"), image("two", "Product", "Shop"),
    { id: "font1", name: "Inter", type: "font", source: "data:font/woff2;base64,AA==", folder: "Brand" }];
  assert.deepEqual(searchMediaAssets(assets, { query: "hero" }).map(item => item.id), ["one"]);
  assert.deepEqual(searchMediaAssets(assets, { type: "font" }).map(item => item.id), ["font1"]);
  assert.deepEqual(searchMediaAssets(assets, { folder: "Brand" }).map(item => item.id), ["one", "font1"]);
  assert.deepEqual(listMediaFolders(assets), ["Brand", "Shop"]);
});

test("deletes only the requested media asset", () => {
  const assets = [image("one", "One"), image("two", "Two")];
  assert.deepEqual(removeMediaAsset(assets, "one"), [assets[1]]);
  assert.deepEqual(removeMediaAsset(assets, "missing"), assets);
});
