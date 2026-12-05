import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeMediaAsset,
  addMediaAsset,
  updateMediaAsset,
  removeMediaAsset,
  searchMediaAssets,
  listMediaFolders,
  stableMediaId,
  normalizeMediaFolders,
  collectWebsiteMediaAssets,
  removeMediaAssetFromWebsite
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


test("media assets reject unsafe URL schemes, credentials and unsupported embedded formats", () => {
  assert.equal(normalizeMediaAsset(image("script", "Script", "Unsorted", { source: "javascript:alert(1)" })), null);
  assert.equal(normalizeMediaAsset(image("credential", "Credential", "Unsorted", { source: "https://user:password@example.com/image.webp" })), null);
  assert.equal(normalizeMediaAsset(image("svg", "SVG", "Unsorted", { source: "data:image/svg+xml;base64,PHN2Zz4=" })), null);
  assert.equal(normalizeMediaAsset({ id: "bad-font", name: "Bad Font", type: "font", source: "data:text/html;base64,AA==" }), null);
});

test("normalizes folder metadata to bounded safe names and stable asset keys", () => {
  const id = stableMediaId("image", "https://cdn.example.test/hero.webp");
  assert.match(id, /^media-[a-f0-9]{16}$/);
  assert.deepEqual(normalizeMediaFolders({
    [id]: " Brand / Campaign ",
    "bad-key": "Ignore",
    [stableMediaId("font", "font-data")]: "A".repeat(80)
  }), {
    [id]: "Brand - Campaign",
    [stableMediaId("font", "font-data")]: "A".repeat(32)
  });
});

test("collects deduplicated page images, icons, favicon and custom fonts without duplicating project data", () => {
  const source = "https://cdn.example.test/hero.webp";
  const fontData = "data:font/woff2;base64,AA==";
  const imageId = stableMediaId("image", source);
  const website = {
    pages: [{
      title: "Home",
      socialImageUrl: source,
      sections: [
        { title: "Hero", image: source, heroBackgroundImage: source, iconImage: "https://cdn.example.test/icon.webp" },
        { title: "About", image: source }
      ]
    }],
    seo: { faviconUrl: "https://cdn.example.test/favicon.webp" },
    customFonts: [{ id: "font-1", name: "Inter", format: "woff2", dataUrl: fontData }],
    theme: { font: '"Inter", sans-serif', headingFont: "Arial, sans-serif" },
    mediaFolders: { [imageId]: "Brand" }
  };
  const assets = collectWebsiteMediaAssets(website);
  const hero = assets.find(asset => asset.id === imageId);
  assert.equal(hero.usageCount, 4);
  assert.equal(hero.folder, "Brand");
  assert.equal(assets.filter(asset => asset.source === source).length, 1);
  assert.ok(assets.some(asset => asset.type === "icon" && asset.source.includes("icon.webp")));
  assert.ok(assets.some(asset => asset.type === "icon" && asset.source.includes("favicon.webp")));
  const font = assets.find(asset => asset.type === "font");
  assert.equal(font.usageCount, 1);
  assert.equal(font.fontId, "font-1");
});

test("deleting a media asset removes all managed references but preserves unrelated project data", () => {
  const source = "https://cdn.example.test/hero.webp";
  const id = stableMediaId("image", source);
  const website = {
    mediaFolders: { [id]: "Brand" },
    pages: [{ title: "Home", socialImageUrl: source, sections: [
      { image: source, heroBackgroundImage: source, iconImage: "https://cdn.example.test/icon.webp" }
    ] }],
    seo: { faviconUrl: "https://cdn.example.test/favicon.webp" },
    theme: { accent: "#123456" }
  };
  const asset = collectWebsiteMediaAssets(website).find(item => item.id === id);
  const updated = removeMediaAssetFromWebsite(website, asset);
  assert.equal(updated.pages[0].socialImageUrl, "");
  assert.equal(updated.pages[0].sections[0].image, "");
  assert.equal(updated.pages[0].sections[0].heroBackgroundImage, "");
  assert.equal(updated.pages[0].sections[0].iconImage, "https://cdn.example.test/icon.webp");
  assert.equal(updated.seo.faviconUrl, "https://cdn.example.test/favicon.webp");
  assert.deepEqual(updated.mediaFolders, {});
  assert.equal(updated.theme.accent, "#123456");
});

test("deleting a custom font removes its theme usage and preserves other fonts", () => {
  const website = {
    customFonts: [
      { id: "font-1", name: "Inter", format: "woff2", dataUrl: "data:font/woff2;base64,AA==" },
      { id: "font-2", name: "Display", format: "woff2", dataUrl: "data:font/woff2;base64,AQ==" }
    ],
    theme: { font: '"Inter", sans-serif', headingFont: '"Inter", sans-serif' }
  };
  const asset = collectWebsiteMediaAssets(website).find(item => item.fontId === "font-1");
  const updated = removeMediaAssetFromWebsite(website, asset);
  assert.deepEqual(updated.customFonts.map(font => font.id), ["font-2"]);
  assert.equal(updated.theme.font, "Arial, sans-serif");
  assert.equal(updated.theme.headingFont, "Arial, sans-serif");
});
