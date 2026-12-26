import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalizeMediaAsset,
  normalizeMediaLibraryAssets,
  addMediaAsset,
  updateMediaAsset,
  removeMediaAsset,
  searchMediaAssets,
  listMediaFolders,
  collectWebsiteMediaAssets,
  normalizeMediaFolderAssignments,
  updateMediaFolderAssignment,
  pruneMediaFolderAssignments,
  pruneMediaMetadataAssignments,
  removeMediaAssetReferences,
  normalizeMediaFolders,
  normalizeMediaMetadataAssignments,
  updateMediaMetadataAssignment,
  buildMediaRightsManifest,
  buildExportedMediaRightsManifest,
  normalizeImportedMediaRightsManifest,
  parseMediaRightsManifest,
  restoreImportedMediaRights,
  stableMediaId,
  updateMediaAssetMetadataInWebsite,
  getEmbeddedImagePayloadSize,
  canReuseEmbeddedImage,
  removeMediaAssetFromWebsite,
  safeMediaUrl,
  safeVideoUrl,
  safeAudioUrl,
  safeVideoCaptionsUrl
} from "../src/studio/media-library.js";

const websiteStudioSource = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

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
  assert.equal(normalizeMediaAsset({ ...image("script", "Script"), source: "javascript:alert(1)" }), null);
  assert.equal(normalizeMediaAsset({ ...image("credentialed", "Credentialed"), source: "https://user:pass@example.test/image.webp" }), null);
  assert.equal(normalizeMediaAsset({ ...image("bad-data", "Bad data"), source: "data:text/html,hello" }), null);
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

test("collects and deduplicates media already used by sections, pages, favicon and custom fonts", () => {
  const sharedImage = "https://cdn.example.test/shared.webp";
  const website = {
    name: "Brand",
    mediaFolders: {},
    seo: { faviconUrl: "https://cdn.example.test/favicon.webp" },
    customFonts: [{ id: "font-1", name: "Inter", dataUrl: "data:font/woff2;base64,AA==" }],
    pages: [
      { id: "home", title: "Home", socialImageUrl: sharedImage, sections: [
        { id: "hero", type: "hero", title: "Hero", image: sharedImage, heroBackgroundImage: sharedImage },
        { id: "features", type: "features", title: "Features", iconImage: "https://cdn.example.test/icon.webp" }
      ] }
    ]
  };
  const assets = collectWebsiteMediaAssets(website);
  const shared = assets.find(item => item.source === sharedImage);
  assert.equal(assets.length, 4);
  assert.equal(shared.usages.length, 3);
  assert.equal(assets.find(item => item.type === "font").name, "Inter");
  assert.equal(assets.find(item => item.name === "Brand favicon").usages[0].field, "faviconUrl");
});

test("folder assignments are compact, normalized and pruned to live assets", () => {
  const normalized = normalizeMediaFolderAssignments({ one: " Brand   Photos ", two: "Unsorted", bad: "" });
  assert.deepEqual(normalized, { one: "Brand Photos" });
  const moved = updateMediaFolderAssignment(normalized, "two", "Campaigns");
  assert.deepEqual(moved, { one: "Brand Photos", two: "Campaigns" });
  assert.deepEqual(pruneMediaFolderAssignments(moved, [{ id: "one" }]), { one: "Brand Photos" });
});

test("removing a media item clears every section/page/site reference without deleting other assets", () => {
  const shared = "https://cdn.example.test/shared.webp";
  const website = {
    name: "Brand",
    mediaFolders: {},
    seo: { faviconUrl: shared },
    customFonts: [],
    theme: {},
    pages: [
      { id: "home", title: "Home", socialImageUrl: shared, sections: [
        { id: "hero", type: "hero", image: shared, heroBackgroundImage: shared },
        { id: "features", type: "features", iconImage: "https://cdn.example.test/icon.webp" }
      ] }
    ]
  };
  const asset = collectWebsiteMediaAssets(website).find(item => item.source === shared);
  const removed = removeMediaAssetReferences(website, asset.id);
  assert.equal(removed.seo.faviconUrl, "");
  assert.equal(removed.pages[0].socialImageUrl, "");
  assert.equal(removed.pages[0].sections[0].image, "");
  assert.equal(removed.pages[0].sections[0].heroBackgroundImage, "");
  assert.equal(removed.pages[0].sections[1].iconImage, "https://cdn.example.test/icon.webp");
  assert.equal(collectWebsiteMediaAssets(removed).some(item => item.source === shared), false);
});


test("Website Studio media compatibility helpers persist folder metadata and remove selected references", () => {
  const source = "https://cdn.example.test/compat.webp";
  const website = {
    mediaFolders: normalizeMediaFolders({}),
    pages: [{ id: "home", title: "Home", sections: [{ id: "hero", image: source }] }],
    seo: {}, customFonts: [], theme: {}
  };
  const asset = collectWebsiteMediaAssets(website).find(item => item.source === source);
  const assigned = updateMediaFolderAssignment(website.mediaFolders, asset.id, "Campaigns");
  assert.equal(normalizeMediaFolders(assigned)[asset.id], "Campaigns");
  const removed = removeMediaAssetFromWebsite({ ...website, mediaFolders: assigned }, asset);
  assert.equal(removed.pages[0].sections[0].image, "");
  assert.deepEqual(removed.mediaFolders, {});
});


test("media metadata is normalized, bounded and rejects malformed assignment keys", () => {
  const normalized = normalizeMediaMetadataAssignments({
    "image-123": { name: "  Hero image  ", alt: "  Main campaign banner  " },
    "bad key": { name: "Ignore" },
    "font-1": { name: "Font" },
    "empty": { name: "  ", alt: "" }
  });
  assert.deepEqual(normalized, {
    "image-123": { name: "Hero image", alt: "Main campaign banner" },
    "font-1": { name: "Font" }
  });
  assert.equal(normalizeMediaMetadataAssignments({
    "image-123": { name: "N".repeat(160), alt: "A".repeat(240) }
  })["image-123"].name.length, 120);
  assert.deepEqual(updateMediaMetadataAssignment(normalized, "image-123", { alt: "New alt" }), {
    "image-123": { name: "Hero image", alt: "New alt" },
    "font-1": { name: "Font" }
  });
});

test("media library name and alt edits persist and update all matching section image descriptions", () => {
  const source = "https://cdn.example.test/brand-hero.webp";
  const website = {
    mediaMetadata: {},
    pages: [{ id: "home", title: "Home", sections: [
      { id: "hero", image: source, imageAlt: "Old hero" },
      { id: "banner", heroBackgroundImage: source, imageAlt: "Old background" }
    ] }],
    seo: {}, customFonts: [], theme: {}
  };
  const asset = collectWebsiteMediaAssets(website).find(item => item.source === source);
  const updated = updateMediaAssetMetadataInWebsite(website, asset.id, {
    name: "Brand campaign hero",
    alt: "A family enjoying the new product outdoors"
  });
  const renamed = collectWebsiteMediaAssets(updated).find(item => item.id === asset.id);
  assert.equal(renamed.name, "Brand campaign hero");
  assert.equal(renamed.alt, "A family enjoying the new product outdoors");
  assert.equal(updated.pages[0].sections[0].imageAlt, "A family enjoying the new product outdoors");
  assert.equal(updated.pages[0].sections[1].imageAlt, "A family enjoying the new product outdoors");
});


test("removing a media item also clears its persisted name, alt and folder metadata", () => {
  const source = "https://cdn.example.test/metadata-cleanup.webp";
  const website = {
    mediaFolders: {},
    mediaMetadata: {},
    pages: [{ id: "home", title: "Home", sections: [{ id: "hero", image: source, imageAlt: "Campaign image" }] }],
    seo: {}, customFonts: [], theme: {}
  };
  const asset = collectWebsiteMediaAssets(website).find(item => item.source === source);
  const assigned = updateMediaFolderAssignment(website.mediaFolders, asset.id, "Campaigns");
  const withMetadata = updateMediaAssetMetadataInWebsite({ ...website, mediaFolders: assigned }, asset.id, {
    name: "Campaign hero",
    alt: "Outdoor campaign"
  });
  const removed = removeMediaAssetFromWebsite(withMetadata, asset);
  assert.deepEqual(removed.mediaFolders, {});
  assert.deepEqual(removed.mediaMetadata, {});
});


test("normalizes and catalogs standalone uploaded media without counting it as a section use", () => {
  const stored = normalizeMediaLibraryAssets([
    { id: "standalone-1", name: "Campaign Hero", type: "image", source: "data:image/png;base64,AA==", folder: "Campaigns", alt: "Campaign hero" },
    { id: "unsafe-1", name: "Unsafe", type: "image", source: "javascript:alert(1)", folder: "Campaigns" },
    { id: "duplicate-1", name: "Duplicate", type: "image", source: "data:image/png;base64,AA==", folder: "Other" }
  ]);
  assert.equal(stored.length, 1);
  const website = {
    mediaLibraryAssets: stored,
    mediaFolders: {},
    mediaMetadata: {},
    pages: [],
    seo: {},
    customFonts: [],
    theme: {}
  };
  const asset = collectWebsiteMediaAssets(website)[0];
  assert.equal(asset.name, "Campaign Hero");
  assert.equal(asset.usageCount, 0);
  assert.equal(asset.libraryAssetId, "standalone-1");
  const deleted = removeMediaAssetReferences(website, asset.id);
  assert.deepEqual(deleted.mediaLibraryAssets, []);
});

test("media library accepts secure video and audio URLs but rejects credentialed or unsafe URLs", () => {
  assert.equal(normalizeMediaAsset({
    id: "video-1", name: "Video", type: "video", source: "https://cdn.example.test/clip.mp4"
  }).type, "video");
  assert.equal(normalizeMediaAsset({
    id: "audio-1", name: "Audio", type: "audio", source: "https://cdn.example.test/song.mp3"
  }).type, "audio");
  assert.equal(normalizeMediaAsset({
    id: "video-bad", name: "Bad", type: "video", source: "https://user:pass@cdn.example.test/clip.mp4"
  }), null);
  assert.equal(normalizeMediaAsset({
    id: "audio-bad", name: "Bad", type: "audio", source: "javascript:alert(1)"
  }), null);
});

test("Website Studio provides secure HTTPS media URL import controls", () => {
  assert.match(websiteStudioSource, /const addMediaUrlToLibrary = \(\) =>/);
  assert.match(websiteStudioSource, /new URL\(source\)/);
  assert.match(websiteStudioSource, /Add HTTPS URL/);
  assert.match(websiteStudioSource, /stableMediaId\(type, source\)/);
});

test("standalone media library storage enforces asset count and embedded payload limits", () => {
  const tooMany = Array.from({ length: 55 }, (_, index) => ({
    id: "image-" + index, name: "Image " + index, type: "image",
    source: "https://cdn.example.test/" + index + ".webp", folder: "Unsorted"
  }));
  assert.equal(normalizeMediaLibraryAssets(tooMany).length, 50);
  const oversized = [{ id: "large", name: "Large", type: "image", source: "data:image/png;base64," + "A".repeat(900100) }];
  assert.equal(normalizeMediaLibraryAssets(oversized).length, 0);
});


test("Website Studio exposes standalone upload, project persistence and reuse of library-only images", () => {
  assert.match(websiteStudioSource, /const uploadMediaLibraryAsset = async/);
  assert.match(websiteStudioSource, /mediaAssetRef/);
  assert.match(websiteStudioSource, /mediaLibraryAssets,/);
  assert.match(websiteStudioSource, /canReuseEmbeddedImage\(website, activeSection\.id, field, selectedMediaAsset\.source, 900000, selectedMediaAsset\.libraryAssetId \|\| ""\)/);
  assert.match(websiteStudioSource, /Upload to Media Library/);
  assert.match(websiteStudioSource, /setSelectedMediaId\(stableMediaId\("image", dataUrl\)\)/);
  assert.match(websiteStudioSource, /This image is already available in the Project Media Library/);
  assert.match(websiteStudioSource, /canReuseEmbeddedImage\(website, activeSection\.id, field, dataUrl\)/);
  assert.match(websiteStudioSource, /canReuseEmbeddedImage\(website, activeSection\.id, "iconImage", dataUrl\)/);
});


test("embedded image budget includes standalone library assets and guards section reuse", () => {
  const existing = "data:image/png;base64," + "A".repeat(100);
  const incoming = "data:image/png;base64," + "B".repeat(500);
  const sectionImage = "data:image/png;base64," + "C".repeat(200);
  const website = {
    mediaLibraryAssets: [
      { id: "library-1", name: "Standalone", type: "image", source: existing, folder: "Unsorted" }
    ],
    pages: [{ id: "home", sections: [{ id: "hero", image: sectionImage }] }]
  };
  assert.equal(getEmbeddedImagePayloadSize(website), existing.length + sectionImage.length);
  assert.equal(canReuseEmbeddedImage(website, "hero", "image", incoming, 900), true);
  assert.equal(canReuseEmbeddedImage(website, "hero", "image", incoming, 600), false);
  assert.equal(canReuseEmbeddedImage(website, "hero", "image", incoming, 600, "library-1"), true);
  assert.equal(canReuseEmbeddedImage(website, "hero", "image", "https://cdn.example.test/hero.webp", 1), true);
});


test("embedded image quota includes page social previews and site favicon", () => {
  const social = "data:image/png;base64," + "S".repeat(80);
  const section = "data:image/png;base64," + "C".repeat(120);
  const favicon = "data:image/png;base64," + "F".repeat(40);
  const library = "data:image/png;base64," + "L".repeat(60);
  const incoming = "data:image/png;base64," + "N".repeat(160);
  const website = {
    pages: [{ socialImageUrl: social, sections: [{ id: "hero", image: section }] }],
    seo: { faviconUrl: favicon },
    mediaLibraryAssets: [{ id: "library", name: "Library", type: "image", source: library, folder: "Unsorted" }]
  };
  const total = social.length + section.length + favicon.length + library.length;
  assert.equal(getEmbeddedImagePayloadSize(website), total);
  assert.equal(canReuseEmbeddedImage(website, "hero", "image", incoming, total - section.length + incoming.length - 1), false);
});


test("standalone library storage deduplicates the same embedded image across image and icon types", () => {
  const source = "data:image/png;base64,AA==";
  const assets = normalizeMediaLibraryAssets([
    { id: "image-copy", name: "Hero image", type: "image", source, folder: "Brand" },
    { id: "icon-copy", name: "Same icon", type: "icon", source, folder: "Icons" }
  ]);
  assert.equal(assets.length, 1);
  assert.equal(assets[0].source, source);
});


test("Media Library provides lazy, user-controlled video and audio previews", () => {
  assert.match(websiteStudioSource, /selectedMediaAsset\.type === "video" && <video aria-label=\{\s*"Preview video:/);
  assert.match(websiteStudioSource, /selectedMediaAsset\.type === "audio" && <audio aria-label=\{\s*"Preview audio:/);
  assert.match(websiteStudioSource, /controls preload="none" playsInline referrerPolicy="no-referrer"/);
  assert.match(websiteStudioSource, /controls preload="none" referrerPolicy="no-referrer"/);
});

test("Website Studio exposes safe section video and audio URL controls with previews and captions", () => {
  assert.match(websiteStudioSource, /ws-section-video-url/);
  assert.match(websiteStudioSource, /ws-section-audio-url/);
  assert.match(websiteStudioSource, /safeVideoUrl\(event\.target\.value\)/);
  assert.match(websiteStudioSource, /safeAudioUrl\(event\.target\.value\)/);
  assert.match(websiteStudioSource, /<video controls playsInline preload="none"/);
  assert.match(websiteStudioSource, /<audio controls preload="none"/);
  assert.match(websiteStudioSource, /ws-section-video-caption/);
  assert.match(websiteStudioSource, /ws-section-audio-caption/);
  assert.match(websiteStudioSource, /ws-section-video-captions-url/);
  assert.match(websiteStudioSource, /safeVideoCaptionsUrl\(event\.target\.value\)/);
  assert.match(websiteStudioSource, /<track kind="captions"/);
  assert.match(websiteStudioSource, /renderWebsiteMediaMarkup\(section\)/);
});


test("media rights metadata is bounded, URL-safe and removed when its asset becomes orphaned", () => {
  const source = "https://cdn.example.test/licensed.webp";
  const website = {
    mediaMetadata: {},
    mediaFolders: {},
    pages: [{ id: "home", title: "Home", sections: [{ id: "hero", image: source, imageAlt: "Hero" }] }],
    seo: {}, customFonts: [], theme: {}
  };
  const asset = collectWebsiteMediaAssets(website)[0];
  const assignments = updateMediaMetadataAssignment({}, asset.id, {
    rightsStatus: "cc-by-nc-sa",
    attribution: "Photographer Example",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    sourceUrl: "https://source.example.test/photo"
  });
  const updated = updateMediaAssetMetadataInWebsite({ ...website, mediaMetadata: assignments }, asset.id, {});
  const collected = collectWebsiteMediaAssets(updated)[0];
  assert.equal(collected.rightsStatus, "cc-by-nc-sa");
  assert.equal(collected.attribution, "Photographer Example");
  assert.equal(collected.licenseUrl, "https://creativecommons.org/licenses/by/4.0/");
  assert.equal(collected.sourceUrl, "https://source.example.test/photo");
  assert.equal(updateMediaMetadataAssignment({}, asset.id, { rightsStatus: "unknown", licenseUrl: "javascript:alert(1)" })[asset.id], undefined);
  assert.deepEqual(pruneMediaMetadataAssignments(assignments, []), {});
  assert.deepEqual(pruneMediaMetadataAssignments(assignments, [asset]), assignments);
});
test("Website Studio exposes media ownership and licensing metadata controls", () => {
  assert.match(websiteStudioSource, /Media rights status/);
  assert.match(websiteStudioSource, /Media attribution/);
  assert.match(websiteStudioSource, /Media license URL/);
  assert.match(websiteStudioSource, /Original media source URL/);
  assert.match(websiteStudioSource, /pruneMediaMetadataAssignments\(normalizeMediaMetadataAssignments\(input\.mediaMetadata\), mediaCatalog\)/);
});
test("Website Studio prunes orphaned media metadata after project edits and requires attribution for CC licenses", () => {
  assert.match(websiteStudioSource, /pruneMediaMetadataAssignments\(website\.mediaMetadata, mediaAssets\)/);
  assert.match(websiteStudioSource, /mediaRightsDraft\.startsWith\("cc-by"\)/);
  assert.match(websiteStudioSource, /Add the creator attribution required by this Creative Commons license/);
  assert.match(websiteStudioSource, /mediaRightsDraft === "licensed" && !mediaLicenseUrlDraft\.trim\(\)/);
});

test("Website Studio loads rights and attribution metadata when selecting existing media assets", () => {
  assert.match(websiteStudioSource, /setMediaRightsDraft\(existing\.rightsStatus \|\| "unknown"\)/);
  assert.match(websiteStudioSource, /setMediaAttributionDraft\(existing\.attribution \|\| ""\)/);
  assert.match(websiteStudioSource, /setMediaLicenseUrlDraft\(existing\.licenseUrl \|\| ""\)/);
  assert.match(websiteStudioSource, /setMediaRightsDraft\(asset\.rightsStatus \|\| "unknown"\)/);
});

test("Pre-publish quality audit warns about unverified media rights and enforces media quota", () => {
  assert.match(websiteStudioSource, /const unverifiedRights = mediaAssets\.filter/);
  assert.match(websiteStudioSource, /Media Rights/);
  assert.match(websiteStudioSource, /Creative Commons BY asset\(s\) are missing required creator attribution/);
  assert.match(websiteStudioSource, /Embedded image data exceeds the 900 KB project media quota/);
});

test("media rights manifest exports attribution without exposing embedded data URLs", () => {
  const manifest = buildMediaRightsManifest([{
    id: "hero-1",
    name: "Campaign hero",
    type: "image",
    source: "data:image/webp;base64,SECRET_IMAGE_BYTES",
    rightsStatus: "cc-by",
    attribution: "Photographer Example",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    sourceUrl: "https://source.example.test/photo",
    usageLabels: ["Home · Hero image"]
  }, {
    id: "embedded-2",
    name: "Embedded image",
    type: "image",
    source: "data:image/png;base64,OTHER_IMAGE_BYTES",
    rightsStatus: "original",
    usageLabels: []
  }]);
  assert.match(manifest, /Asset ID: hero-1/);
  assert.match(manifest, /Campaign hero/);
  assert.match(manifest, /Photographer Example/);
  assert.ok(manifest.includes("https://creativecommons.org/licenses/by/4.0/"));
  assert.match(manifest, /Embedded in exported website/);
  assert.doesNotMatch(manifest, /SECRET_IMAGE_BYTES|data:image/);
  assert.equal(buildMediaRightsManifest([]), "");
});
test("Website ZIP export includes the private media rights and attribution manifest", () => {
  assert.match(websiteStudioSource, /zip\.file\("MEDIA-RIGHTS\.txt", mediaRightsManifest\)/);
  assert.ok(websiteStudioSource.includes("buildExportedMediaRightsManifest(collectWebsiteMediaAssets(website), website.importedMediaRightsManifest)"));
});


test("ZIP export preserves an imported rights record when no current media assets exist", () => {
  const imported = "MEDIA RIGHTS & ATTRIBUTION RECORD\\nAsset ID: imported-1\\nRights status: owned";
  assert.equal(buildExportedMediaRightsManifest([], imported), imported);
});

test("ZIP export combines current rights with retained imported records without recursive duplication", () => {
  const assets = [{
    id: "current-1", name: "Current image", type: "image",
    source: "https://cdn.example.test/current.webp", rightsStatus: "original"
  }];
  const imported = "MEDIA RIGHTS & ATTRIBUTION RECORD\\nAsset ID: imported-1\\nRights status: owned";
  const first = buildExportedMediaRightsManifest(assets, imported);
  assert.ok(first.includes("Asset ID: current-1"));
  assert.ok(first.includes("Asset ID: imported-1"));
  const second = buildExportedMediaRightsManifest(assets, first);
  assert.equal(second, first);
  assert.equal((second.match(/Asset ID: current-1/g) || []).length, 1);
  assert.equal((second.match(/Asset ID: imported-1/g) || []).length, 1);
});

test("Media Library shows standalone asset and embedded-image storage quotas", () => {
  assert.match(websiteStudioSource, /Standalone assets: \{website\.mediaLibraryAssets\?\.length \|\| 0\}\/50/);
  assert.match(websiteStudioSource, /getEmbeddedImagePayloadSize\(website\) \/ 1024/);
  assert.match(websiteStudioSource, /900 KB/);
});

test("imported rights-manifest notice is source-neutral for ZIP and folder imports", () => {
  assert.ok(websiteStudioSource.includes("MEDIA-RIGHTS.txt: safely restored"));
  assert.ok(websiteStudioSource.includes("No name-based or approximate matching was used."));
  assert.ok(!websiteStudioSource.includes("The ZIP included MEDIA-RIGHTS.txt"));
});


test("normalizes and bounds imported media-rights records for durable project retention", () => {
  const raw = String.fromCharCode(0xfeff) + "MEDIA RIGHTS & ATTRIBUTION RECORD\\nAsset ID: image-1\\nRights status: owned" + String.fromCharCode(0);
  assert.equal(normalizeImportedMediaRightsManifest(raw), "MEDIA RIGHTS & ATTRIBUTION RECORD\\nAsset ID: image-1\\nRights status: owned");
  assert.equal(normalizeImportedMediaRightsManifest(null), "");
  assert.equal(normalizeImportedMediaRightsManifest(""), "");
  assert.equal(normalizeImportedMediaRightsManifest("x".repeat(100001)).length, 100000);
});

test("Website Studio persists and visibly exposes retained imported rights records", () => {
  assert.ok(websiteStudioSource.includes("importedMediaRightsManifest: normalizeImportedMediaRightsManifest(input.importedMediaRightsManifest)"));
  assert.ok(websiteStudioSource.includes("importedMediaRightsManifest: normalizeImportedMediaRightsManifest(imported.mediaRightsManifest)"));
  assert.ok(websiteStudioSource.includes("Retained imported media-rights record"));
  assert.ok(websiteStudioSource.includes('aria-label="Retained imported media-rights manifest" readOnly'));
});


test("parses bounded media-rights records and rejects unsafe metadata URLs", () => {
  const source = "data:image/png;base64,AA==";
  const id = stableMediaId("image", source);
  const manifest = [
    "MEDIA RIGHTS & ATTRIBUTION RECORD",
    "This owner-maintained record is not independent legal verification.",
    "",
    "Asset ID: " + id,
    "Asset: Campaign hero",
    "Type: image",
    "Rights status: cc-by",
    "Attribution: Photographer Example",
    "License terms: https://creativecommons.org/licenses/by/4.0/",
    "Original source: javascript:alert(1)",
    ""
  ].join("\n");
  const records = parseMediaRightsManifest(manifest);
  assert.equal(records.length, 1);
  assert.equal(records[0].id, id);
  assert.equal(records[0].rightsStatus, "cc-by");
  assert.equal(records[0].attribution, "Photographer Example");
  assert.equal(records[0].licenseUrl, "https://creativecommons.org/licenses/by/4.0/");
  assert.equal(records[0].sourceUrl, undefined);
  assert.deepEqual(parseMediaRightsManifest("untrusted text\\nAsset ID: " + id), []);
  const duplicate = manifest + manifest.slice(manifest.indexOf("Asset ID:"));
  assert.deepEqual(parseMediaRightsManifest(duplicate), []);
  const ambiguous = restoreImportedMediaRights(duplicate, [{ type: "image", source }]);
  assert.equal(ambiguous.manifestRecordCount, 2);
  assert.equal(ambiguous.restoredCount, 0);
  assert.equal(ambiguous.unmatchedCount, 2);
});

test("restores imported rights only when stable asset IDs exactly match embedded media", () => {
  const matchedSource = "data:image/png;base64,AA==";
  const unmatchedSource = "data:image/png;base64,AQ==";
  const matchedId = stableMediaId("image", matchedSource);
  const manifest = [
    "MEDIA RIGHTS & ATTRIBUTION RECORD",
    "",
    "Asset ID: " + matchedId,
    "Asset: Licensed hero",
    "Type: image",
    "Rights status: cc-by-sa",
    "Attribution: Creator Name",
    "License terms: https://creativecommons.org/licenses/by-sa/4.0/",
    "Original source: https://source.example.test/hero",
    ""
  ].join("\n");
  const restored = restoreImportedMediaRights(manifest, [
    { name: "hero.png", type: "image", source: matchedSource },
    { name: "different.png", type: "image", source: unmatchedSource }
  ]);
  assert.equal(restored.mediaLibraryAssets.length, 1);
  assert.equal(restored.restoredCount, 1);
  assert.equal(restored.unmatchedCount, 0);
  assert.equal(restored.mediaMetadata[matchedId].rightsStatus, "cc-by-sa");
  assert.equal(restored.mediaMetadata[matchedId].attribution, "Creator Name");
  assert.equal(restored.mediaLibraryAssets[0].name, "Licensed hero");
  const catalog = collectWebsiteMediaAssets({
    mediaLibraryAssets: restored.mediaLibraryAssets,
    mediaMetadata: restored.mediaMetadata,
    pages: [], seo: {}, customFonts: [], theme: {}
  });
  assert.equal(catalog.find(asset => asset.id === matchedId).rightsStatus, "cc-by-sa");
  assert.equal(catalog.some(asset => asset.source === unmatchedSource), false);
});

test("Website Studio restores exact-ID rights metadata and imports validated assets into the project library", () => {
  assert.match(websiteStudioSource, /restoreImportedMediaRights\(imported\.mediaRightsManifest, imported\.mediaAssets\)/);
  assert.match(websiteStudioSource, /mediaLibraryAssets: restoredMedia\.mediaLibraryAssets/);
  assert.match(websiteStudioSource, /mediaMetadata: restoredMedia\.mediaMetadata/);
  assert.match(websiteStudioSource, /restoredMedia\.restoredCount/);
});


test("ZIP rights export removes restored stable-ID duplicates but retains unmatched original records", () => {
  const assets = [{
    id: "same-1", name: "Matched", type: "image",
    source: "https://cdn.example.test/matched.webp", rightsStatus: "owned"
  }];
  const imported = [
    "MEDIA RIGHTS & ATTRIBUTION RECORD",
    "",
    "Asset ID: same-1",
    "Asset: Old matched name",
    "Type: image",
    "Rights status: owned",
    "",
    "Asset ID: orphan-1",
    "Asset: Original orphan",
    "Type: image",
    "Rights status: cc-by",
    "Attribution: Creator",
    ""
  ].join("\n");
  const exported = buildExportedMediaRightsManifest(assets, imported);
  assert.equal((exported.match(/Asset ID: same-1/g) || []).length, 1);
  assert.equal((exported.match(/Asset ID: orphan-1/g) || []).length, 1);
  assert.ok(exported.includes("Original orphan"));
});


test("private project JSON round-trip retains restored media rights and unmatched source manifest", () => {
  const source = "data:image/webp;base64,AQID";
  const id = stableMediaId("image", source);
  const manifest = [
    "MEDIA RIGHTS & ATTRIBUTION RECORD",
    "",
    "Asset ID: " + id,
    "Asset: Backup hero",
    "Type: image",
    "Rights status: cc-by",
    "Attribution: Backup creator",
    "License terms: https://creativecommons.org/licenses/by/4.0/",
    ""
  ].join("\n");
  const restored = restoreImportedMediaRights(manifest, [{ name: "hero.webp", type: "image", source }]);
  const backup = JSON.parse(JSON.stringify({
    mediaLibraryAssets: restored.mediaLibraryAssets,
    mediaMetadata: restored.mediaMetadata,
    importedMediaRightsManifest: manifest
  }));
  const assets = normalizeMediaLibraryAssets(backup.mediaLibraryAssets);
  const catalog = collectWebsiteMediaAssets({
    ...backup,
    mediaLibraryAssets: assets,
    mediaMetadata: normalizeMediaMetadataAssignments(backup.mediaMetadata),
    pages: [], seo: {}, customFonts: [], theme: {}
  });
  const metadata = pruneMediaMetadataAssignments(backup.mediaMetadata, catalog);
  assert.equal(catalog[0].id, id);
  assert.equal(catalog[0].rightsStatus, "cc-by");
  assert.equal(catalog[0].attribution, "Backup creator");
  assert.equal(metadata[id].licenseUrl, "https://creativecommons.org/licenses/by/4.0/");
  assert.equal(backup.importedMediaRightsManifest, manifest);
});

test("private project backup export and import normalize media rights fields", () => {
  assert.match(websiteStudioSource, /const downloadProjectJSON = \(\) =>/);
  assert.match(websiteStudioSource, /serializeWebsiteProjectBackup\(getPrivateBackupProject\(\)\)/);
  assert.match(websiteStudioSource, /const rawProject = parseWebsiteProjectBackup\(await file\.text\(\)\)/);
  assert.match(websiteStudioSource, /normalizeWebsite\(\{\s*\.\.\.rawProject/);
  assert.match(websiteStudioSource, /const mediaLibraryAssets = normalizeMediaLibraryAssets\(input\.mediaLibraryAssets\)/);
  assert.match(websiteStudioSource, /mediaMetadata: pruneMediaMetadataAssignments\(normalizeMediaMetadataAssignments\(input\.mediaMetadata\), mediaCatalog\)/);
  assert.match(websiteStudioSource, /importedMediaRightsManifest: normalizeImportedMediaRightsManifest\(input\.importedMediaRightsManifest\)/);
});


test("embedded image quota counts custom-code HTML, CSS, JS and React data URIs", () => {
  const imageData = "data:image/svg+xml,%3Csvg%3E";
  const website = {
    pages: [],
    customCode: {
      html: '<img src="' + imageData + '">',
      css: '.hero{background:url("' + imageData + '")}',
      js: 'const icon = "' + imageData + '";',
      react: 'const preview = "' + imageData + '";'
    }
  };
  const incoming = "data:image/png;base64,AAAA";
  const currentSize = imageData.length * 4;
  assert.equal(getEmbeddedImagePayloadSize(website), currentSize);
  assert.equal(canReuseEmbeddedImage(website, "missing", "image", incoming, currentSize + incoming.length), true);
  assert.equal(canReuseEmbeddedImage(website, "missing", "image", incoming, currentSize + incoming.length - 1), false);
});


test("embedded image quota counts complete data URLs in custom code without consuming surrounding markup", () => {
  const dataUrl = "data:image/png;base64,QUJDRA==";
  const website = {
    customCode: {
      html: '<img src="' + dataUrl + '">',
      css: ".hero{background-image:url('" + dataUrl + "')}",
      js: 'const image = "' + dataUrl + '";',
      react: "const image = '" + dataUrl + "';"
    }
  };
  assert.equal(getEmbeddedImagePayloadSize(website), dataUrl.length * 4);
});

test("media quota ignores whitespace and markup after an embedded image token", () => {
  const dataUrl = "data:image/webp;base64,QUJDRA==";
  const website = { customCode: { html: '<img src="' + dataUrl + '" alt="hero">\n<p>content</p>' } };
  assert.equal(getEmbeddedImagePayloadSize(website), dataUrl.length);
});

test("media rights fields survive local, cloud, version-restore and duplicate project paths", () => {
  assert.match(websiteStudioSource, /mediaLibraryAssets,\s*mediaFolders: pruneMediaFolderAssignments/);
  assert.match(websiteStudioSource, /mediaMetadata: pruneMediaMetadataAssignments\(normalizeMediaMetadataAssignments\(input\.mediaMetadata\), mediaCatalog\)/);
  assert.match(websiteStudioSource, /importedMediaRightsManifest: normalizeImportedMediaRightsManifest\(input\.importedMediaRightsManifest\)/);
  assert.match(websiteStudioSource, /const duplicateCloudProject = async \(\) => \{[\s\S]*?\.\.\.website,[\s\S]*?project: duplicate/);
  assert.match(websiteStudioSource, /cloudProjectAction\("save", \{ projectName, project: website \}\)/);
  assert.match(websiteStudioSource, /normalizeWebsite\(\{ \.\.\.data\.project, ownerKey: website\.ownerKey \}, website\)/);
  assert.match(websiteStudioSource, /normalizeWebsite\(data\.project, website\)/);
  assert.match(websiteStudioSource, /const duplicate = normalizeWebsite\(\{[\s\S]*?\.\.\.original,[\s\S]*?projectId: makeProjectId\(\)/);
  assert.match(websiteStudioSource, /const duplicate = \{[\s\S]*?\.\.\.website,[\s\S]*?projectId: makeProjectId\(\)/);
  assert.match(websiteStudioSource, /normalizeWebsite\(\{\s*\.\.\.rawProject/);
});

test("cloud project duplication creates an isolated unpublished project and preserves the active editor on save failure", () => {
  const duplicateStart = websiteStudioSource.indexOf("const duplicateCloudProject = async () => {");
  const duplicateEnd = websiteStudioSource.indexOf("\n  const downloadPrivateBackup", duplicateStart);
  const duplicate = websiteStudioSource.slice(duplicateStart, duplicateEnd);
  assert.ok(duplicateStart >= 0 && duplicateEnd > duplicateStart);
  assert.match(duplicate, /projectId:\s*makeProjectId\(\)/);
  assert.match(duplicate, /ownerKey:\s*makeOwnerKey\(\)/);
  assert.match(duplicate, /publishedUrl:\s*""/);
  assert.match(duplicate, /hostingProvider:\s*"pages"/);
  assert.match(duplicate, /customDomain:\s*null/);
  assert.match(duplicate, /sharedDomain:\s*null/);
  assert.ok(duplicate.indexOf('await cloudProjectAction("save"') < duplicate.indexOf("replaceWebsiteAndResetHistory(duplicate)"));
  assert.match(duplicate, /catch \(error\) \{[\s\S]*?Cloud project duplication failed/);
});

test("cloud project API stores media fields intact while excluding the private Owner Key", async () => {
  const cloudApi = await readFile(new URL("../functions/api/cloud-project.js", import.meta.url), "utf8");
  assert.match(cloudApi, /const \{ ownerKey: ignoredOwnerKey, \.\.\.safeProject \} = project/);
  assert.match(cloudApi, /const projectJson = JSON\.stringify\(safeProject\)/);
  assert.match(cloudApi, /project_json, created_at\)[\s\S]*?SELECT project_id, current_version, project_json/);
  assert.match(cloudApi, /let restoredProject;[\s\S]*?restoredProject = JSON\.parse\(snapshot\.project_json\)/);
  assert.match(cloudApi, /project: restoredProject/);
});


test("editing a media asset cannot bypass duplicate or embedded-data storage limits", () => {
  const data = "data:image/png;base64," + "A".repeat(40);
  const current = [
    { id: "first", name: "First", type: "image", source: "https://cdn.example.test/first.webp", folder: "Unsorted", alt: "" },
    { id: "second", name: "Second", type: "image", source: "https://cdn.example.test/second.webp", folder: "Unsorted", alt: "" }
  ];
  assert.equal(updateMediaAsset(current, "first", { source: current[1].source }), current);
  const nearLimit = [
    { id: "large", name: "Large", type: "image", source: "data:image/png;base64," + "B".repeat(899970), folder: "Unsorted", alt: "" },
    { id: "small", name: "Small", type: "image", source: "https://cdn.example.test/small.webp", folder: "Unsorted", alt: "" }
  ];
  assert.equal(updateMediaAsset(nearLimit, "small", { source: data }), nearLimit);
  const allowed = updateMediaAsset(current, "first", { name: "Renamed" });
  assert.notEqual(allowed, current);
  assert.equal(allowed[0].name, "Renamed");
  assert.equal(allowed[1].id, "second");
});


test("cloud version history filters malformed, duplicate and unbounded records", async () => {
  const cloudApi = await readFile(new URL("../functions/api/cloud-project.js", import.meta.url), "utf8");
  assert.match(cloudApi, /const seenVersions = new Set\(\);[\s\S]*?Date\.parse\(row\.created_at\)[\s\S]*?Number\.isSafeInteger\(version\)[\s\S]*?seenVersions\.has\(version\)/);
  assert.match(cloudApi, /if \(versions\.length >= MAX_VERSIONS\) break/);
  assert.match(websiteStudioSource, /const seenVersions = new Set\(\);[\s\S]*?const version = entry && Number\(entry\.version\)[\s\S]*?const savedAt = typeof entry\?\.savedAt === "string" && Number\.isFinite\(Date\.parse\(entry\.savedAt\)\)[\s\S]*?!Number\.isSafeInteger\(version\)[\s\S]*?safeVersions\.length >= 20/);
});

test("cloud version restore validates stored JSON and project identity before any D1 mutation", async () => {
  const cloudApi = await readFile(new URL("../functions/api/cloud-project.js", import.meta.url), "utf8");
  const restoreStart = cloudApi.indexOf('if (action === "restore")');
  const restoreEnd = cloudApi.indexOf('if (action === "rename")', restoreStart);
  const restore = cloudApi.slice(restoreStart, restoreEnd);
  assert.ok(restoreStart >= 0 && restoreEnd > restoreStart);
  assert.match(restore, /Number\.isSafeInteger\(version\)/);
  assert.match(restore, /try \{\s*restoredProject = JSON\.parse\(snapshot\.project_json\);\s*\} catch/);
  assert.match(restore, /restoredProject\.projectId !== projectId/);
  assert.match(restore, /!Array\.isArray\(restoredProject\.pages\)/);
  assert.ok(restore.indexOf("restoredProject = JSON.parse") < restore.indexOf("await env.DB.batch"));
  assert.match(websiteStudioSource, /data\.project\.projectId !== website\.projectId[\s\S]*?Array\.isArray\(data\.project\.pages\)/);
});


test("HTTPS image URL intake accepts only safe bounded URL values and preserves linked-source semantics", () => {
  assert.equal(normalizeMediaAsset({
    id: "remote-image", name: "Remote", type: "image", source: "https://cdn.example.test/images/hero.webp"
  })?.source, "https://cdn.example.test/images/hero.webp");
  for (const source of [
    "http://cdn.example.test/hero.webp",
    "javascript:alert(1)",
    "https://user:pass@cdn.example.test/hero.webp",
    "https://" + "a".repeat(2050)
  ]) {
    assert.equal(normalizeMediaAsset({ id: "unsafe-url", name: "Unsafe", type: "image", source }), null, source.slice(0, 80));
  }
  assert.match(websiteStudioSource, /const addMediaUrlToLibrary = \(\) =>/);
  assert.match(websiteStudioSource, /addMediaAsset\(website\.mediaLibraryAssets, \{[\s\S]*?id: makeId\(\), name, type, source/);
  assert.match(websiteStudioSource, /Enter a valid HTTPS media URL without username or password credentials/);
});


test("Website Studio image processing and preview preserve responsive dimensions and aspect ratio", () => {
  assert.ok(websiteStudioSource.includes("getScaledImageDimensions(image.naturalWidth, image.naturalHeight, 1400)"));
  assert.ok(websiteStudioSource.includes("getScaledImageDimensions(image.naturalWidth, image.naturalHeight, maxDimension)"));
  assert.ok(websiteStudioSource.includes('class="section-image"'));
  assert.ok(websiteStudioSource.includes('loading="lazy" decoding="async"'));
  assert.ok(websiteStudioSource.includes(".section-image{display:block;width:auto;max-width:100%;height:auto;max-height:420px;object-fit:contain"));
  assert.ok(websiteStudioSource.includes(".product-image{display:block;width:100%;aspect-ratio:4/3;object-fit:cover"));
});


test("image alt text editor persists bounded descriptions and quality audit is wired to section metadata", () => {
  assert.ok(websiteStudioSource.includes('id="ws-section-image-alt"'));
  assert.ok(websiteStudioSource.includes('value={activeSection.imageAlt || ""}'));
  assert.ok(websiteStudioSource.includes("updateSection(activeSection.id, { imageAlt: e.target.value.slice(0, 300) })"));
  assert.ok(websiteStudioSource.includes("findSectionsMissingImageAltText(website.pages)"));
  assert.ok(websiteStudioSource.includes("Add descriptive alt text to this image."));
  assert.ok(websiteStudioSource.includes("auditCustomHtmlAccessibility(customHTML)"));
  assert.equal(websiteStudioSource.includes("missingCustomAlt"), false);
});


test("section icon upload and HTTPS URL intake validate, preview and export decorative icon markup", () => {
  const handlerStart = websiteStudioSource.indexOf("const uploadIcon = async");
  const handlerEnd = websiteStudioSource.indexOf("const updateItem", handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart);
  const handler = websiteStudioSource.slice(handlerStart, handlerEnd);
  assert.ok(handler.includes("validateImageUploadFile(file"));
  assert.ok(handler.includes('allowedTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"]'));
  assert.ok(handler.includes("maxBytes: 120 * 1024"));
  assert.ok(handler.includes("safeImageSource(dataUrl)"));
  assert.ok(handler.includes('canReuseEmbeddedImage(website, activeSection.id, "iconImage", dataUrl)'));
  assert.ok(handler.includes("updateSection(activeSection.id, { iconImage: dataUrl })"));

  assert.ok(websiteStudioSource.includes("const iconSource = safeImageSource(section.iconImage)"));
  assert.ok(websiteStudioSource.includes('class="section-icon"'));
  assert.ok(websiteStudioSource.includes('alt="" aria-hidden="true"'));
  assert.ok(websiteStudioSource.includes("makePageHTML(website, website.pages[0], \"\", { mode: \"export\" })"));
  assert.ok(websiteStudioSource.includes('updateSection(activeSection.id, { iconImage: safeUrl })'));
  assert.ok(websiteStudioSource.includes('alt="Selected icon preview"'));
});


test("custom font upload, normalization and export enforce format and embedded byte limits", () => {
  assert.ok(websiteStudioSource.includes("validateCustomFontFile(file)"));
  assert.ok(websiteStudioSource.includes("MAX_CUSTOM_FONT_COUNT"));
  assert.ok(websiteStudioSource.includes("MAX_CUSTOM_FONT_FILE_BYTES"));
  assert.ok(websiteStudioSource.includes("getEmbeddedFontByteLength(font.dataUrl)"));
  assert.ok(websiteStudioSource.includes("MAX_CUSTOM_FONT_TOTAL_DATA_URL_CHARS"));
  assert.ok(websiteStudioSource.includes("buildCustomFontFaceCSS(website.customFonts)"));
  assert.ok(websiteStudioSource.includes("@font-face{font-family:"));
  assert.ok(websiteStudioSource.includes("font-display:swap"));
  assert.ok(websiteStudioSource.includes("zip.file(`react-source/public/fonts/${fileName}`, base64, { base64: true })"));
});


test("media folder normalization removes unsafe separators, controls and reserved Unsorted assignments", () => {
  const normalized = normalizeMediaFolderAssignments({
    imageA: "  Campaign\\Photos/ Summer  ",
    imageB: "Unsorted",
    imageC: "   ",
    imageD: "x".repeat(80),
    imageE: "Brand\u0000 Assets"
  });
  assert.equal(normalized.imageA, "Campaign-Photos- Summer");
  assert.equal(normalized.imageB, undefined);
  assert.equal(normalized.imageC, undefined);
  assert.equal(normalized.imageD.length, 32);
  assert.equal(normalized.imageE, "Brand Assets");
  assert.deepEqual(normalizeMediaFolderAssignments([]), {});
});

test("folder moves are immutable, bounded and return assets to Unsorted when cleared", () => {
  const original = { one: "Brand" };
  const moved = updateMediaFolderAssignment(original, "two", "  Campaign   2026  ");
  assert.deepEqual(original, { one: "Brand" });
  assert.deepEqual(moved, { one: "Brand", two: "Campaign 2026" });
  const bounded = updateMediaFolderAssignment(moved, "two", "A".repeat(80));
  assert.equal(bounded.two.length, 32);
  assert.deepEqual(updateMediaFolderAssignment(bounded, "two", "Unsorted"), { one: "Brand" });
  assert.deepEqual(updateMediaFolderAssignment(bounded, "two", ""), { one: "Brand" });
});

test("media search matches alt text, source and usage labels with combined filters", () => {
  const assets = [
    { ...image("hero", "Campaign banner", "Brand"), alt: "Sunset over the mountains", usages: [{ label: "Home · Hero image" }] },
    { ...image("product", "Product shot", "Shop"), alt: "Ceramic mug", usages: [{ label: "Store · Product image" }] },
    { id: "video", name: "Demo", type: "video", source: "https://cdn.example.test/demo.mp4", folder: "Brand", alt: "", usages: [] }
  ];
  assert.deepEqual(searchMediaAssets(assets, { query: "SUNSET" }).map(asset => asset.id), ["hero"]);
  assert.deepEqual(searchMediaAssets(assets, { query: "hero" }).map(asset => asset.id), ["hero"]);
  assert.deepEqual(searchMediaAssets(assets, { query: "demo.mp4" }).map(asset => asset.id), ["video"]);
  assert.deepEqual(searchMediaAssets(assets, { type: "image", folder: "Brand" }).map(asset => asset.id), ["hero"]);
  assert.deepEqual(searchMediaAssets(assets, { type: "video", folder: "Shop" }), []);
  assert.deepEqual(listMediaFolders(assets), ["Brand", "Shop"]);
});

test("Media Library search, type/folder filters and folder moves are connected to controlled UI state", () => {
  assert.ok(websiteStudioSource.includes('value={mediaSearch} onChange={event => setMediaSearch(event.target.value)}'));
  assert.ok(websiteStudioSource.includes('value={mediaTypeFilter} onChange={event => setMediaTypeFilter(event.target.value)}'));
  assert.ok(websiteStudioSource.includes('value={mediaFolderFilter} onChange={event => setMediaFolderFilter(event.target.value)}'));
  assert.ok(websiteStudioSource.includes("const mediaFolders = useMemo(() => listMediaFolders(mediaAssets), [mediaAssets])"));
  assert.ok(websiteStudioSource.includes("searchMediaAssets(mediaAssets, {"));
  assert.ok(websiteStudioSource.includes("updateMediaFolderAssignment(website.mediaFolders, selectedMediaAsset.id, mediaFolderDraft)"));
  assert.ok(websiteStudioSource.includes("updateWebsite({ mediaFolders: nextFolders })"));
  assert.ok(websiteStudioSource.includes('aria-label="Search media library"'));
  assert.ok(websiteStudioSource.includes('aria-label="Filter media type"'));
  assert.ok(websiteStudioSource.includes('aria-label="Filter media folder"'));
  assert.ok(websiteStudioSource.includes('aria-label="Selected media folder name"'));
});


test("reusing a library image carries its alt description into the section and preserves stable identity", () => {
  const start = websiteStudioSource.indexOf("const useSelectedMediaAsset =");
  const end = websiteStudioSource.indexOf("\n  const addPage =", start);
  assert.ok(start >= 0 && end > start);
  const handler = websiteStudioSource.slice(start, end);
  assert.ok(handler.includes("const changes = { [field]: selectedMediaAsset.source }"));
  assert.ok(handler.includes('if (field === "image") changes.imageAlt = selectedMediaAsset.alt || ""'));
  assert.ok(handler.includes("updateWebsiteLinkedComponent(current, pageId, sectionId, changes)"));
  assert.ok(handler.includes("asset.id !== libraryAssetId"));
  assert.ok(handler.includes("canReuseEmbeddedImage(website, activeSection.id, field, selectedMediaAsset.source"));
});

test("the same image and icon source is represented once with all section usages", () => {
  const source = "https://cdn.example.test/shared.webp";
  const website = {
    name: "Shared",
    mediaFolders: {},
    mediaLibraryAssets: [
      { id: "image-library", name: "Shared image", type: "image", source, folder: "Brand" },
      { id: "icon-library", name: "Shared icon", type: "icon", source, folder: "Icons" }
    ],
    pages: [{ id: "home", title: "Home", sections: [
      { id: "photo", type: "features", title: "Photo", image: source, imageAlt: "Shared image" },
      { id: "symbol", type: "features", title: "Symbol", iconImage: source }
    ] }]
  };
  const assets = collectWebsiteMediaAssets(website);
  assert.equal(assets.length, 1);
  assert.equal(assets[0].type, "image");
  assert.equal(assets[0].usages.length, 2);
  assert.deepEqual(assets[0].usages.map(item => item.field).sort(), ["iconImage", "image"]);
  assert.equal(stableMediaId("image", source), stableMediaId("icon", source));
});


test("media deletion clears image alt, video/audio, favicon and font references safely", () => {
  const shared = "https://cdn.example.test/shared.webp";
  const video = "https://cdn.example.test/demo.mp4";
  const audio = "https://cdn.example.test/demo.mp3";
  const favicon = "https://cdn.example.test/favicon.webp";
  const fontData = "data:font/woff2;base64,AA==";
  const website = {
    name: "Media cleanup",
    mediaFolders: {},
    mediaMetadata: {},
    seo: { faviconUrl: favicon },
    customFonts: [{ id: "font-1", name: "Inter", dataUrl: fontData }],
    theme: { font: '"Inter", sans-serif', headingFont: '"Inter", sans-serif' },
    pages: [{
      id: "home", title: "Home", socialImageUrl: shared,
      sections: [
        { id: "hero", type: "hero", image: shared, imageAlt: "Old shared alt", heroBackgroundImage: shared },
        { id: "features", type: "features", iconImage: shared },
        { id: "video", type: "video", videoUrl: video },
        { id: "audio", type: "audio", audioUrl: audio }
      ]
    }]
  };
  const all = collectWebsiteMediaAssets(website);
  const sharedAsset = all.find(asset => asset.source === shared);
  let next = removeMediaAssetReferences(website, sharedAsset.id);
  assert.equal(next.pages[0].socialImageUrl, "");
  assert.equal(next.pages[0].sections[0].image, "");
  assert.equal(next.pages[0].sections[0].imageAlt, "");
  assert.equal(next.pages[0].sections[0].heroBackgroundImage, "");
  assert.equal(next.pages[0].sections[1].iconImage, "");

  const videoAsset = collectWebsiteMediaAssets(next).find(asset => asset.type === "video");
  next = removeMediaAssetReferences(next, videoAsset.id);
  assert.equal(next.pages[0].sections[2].videoUrl, "");
  const audioAsset = collectWebsiteMediaAssets(next).find(asset => asset.type === "audio");
  next = removeMediaAssetReferences(next, audioAsset.id);
  assert.equal(next.pages[0].sections[3].audioUrl, "");
  const faviconAsset = collectWebsiteMediaAssets(next).find(asset => asset.source === favicon);
  next = removeMediaAssetReferences(next, faviconAsset.id);
  assert.equal(next.seo.faviconUrl, "");
  const fontAsset = collectWebsiteMediaAssets(next).find(asset => asset.type === "font");
  next = removeMediaAssetReferences(next, fontAsset.id);
  assert.deepEqual(next.customFonts, []);
  assert.equal(next.theme.font, "Arial, sans-serif");
  assert.equal(next.theme.headingFont, "Arial, sans-serif");
});

test("deleting an unknown media ID is a non-mutating no-op and UI requires confirmation", () => {
  const website = { pages: [], seo: {}, theme: {}, customFonts: [], mediaLibraryAssets: [] };
  assert.equal(removeMediaAssetReferences(website, "missing"), website);
  assert.ok(websiteStudioSource.includes("if (!window.confirm(detail)) return;"));
  assert.ok(websiteStudioSource.includes("removeMediaAssetFromWebsite(current, selectedMediaAsset)"));
  assert.ok(websiteStudioSource.includes("setSelectedMediaId(\"\")"));
});


test("Media Library enforces exact 50-item and 900 KB embedded-data boundaries with reason codes", () => {
  const fifty = Array.from({ length: 50 }, (_, index) =>
    image("asset-" + index, "Asset " + index, "Unsorted", "https://cdn.example.test/" + index + ".webp")
  );
  const atLimit = addMediaAsset(fifty, image("asset-50", "Asset 50", "Unsorted", "https://cdn.example.test/50.webp"));
  assert.equal(atLimit.added, false);
  assert.equal(atLimit.reason, "limit");
  assert.equal(atLimit.assets.length, 50);

  const prefix = "data:image/png;base64,";
  const exactSource = prefix + "A".repeat(900000 - prefix.length);
  const exact = addMediaAsset([], image("exact", "Exact", "Unsorted", { source: exactSource }));
  assert.equal(exact.added, true);
  const over = addMediaAsset(exact.assets, image("over", "Over", "Unsorted", { source: "data:image/png;base64,AA==" }));
  assert.equal(over.added, false);
  assert.equal(over.reason, "quota");
  const duplicate = addMediaAsset(exact.assets, image("exact", "Duplicate", "Unsorted", { source: exactSource }));
  assert.equal(duplicate.reason, "duplicate");
});

test("Media Library gives distinct actionable quota and item-limit messages", () => {
  assert.ok(websiteStudioSource.includes("The Project Media Library is full (50 assets). Remove an asset before adding another."));
  assert.ok(websiteStudioSource.includes("Keep all embedded project images and Media Library assets under 900 KB for reliable Cloud Save."));
  assert.ok(websiteStudioSource.includes("The selected image could not be added to the Project Media Library."));
  assert.ok(websiteStudioSource.includes("Standalone assets: {website.mediaLibraryAssets?.length || 0}/50"));
  assert.ok(websiteStudioSource.includes("/ 900 KB"));
});


test("project embedded-image quota accepts exactly 900 KB and rejects one extra character", () => {
  const source = "data:image/png;base64," + "A".repeat(900000 - "data:image/png;base64,".length);
  assert.equal(getEmbeddedImagePayloadSize({ pages: [{ sections: [{ image: source }] }] }), 900000);
  assert.equal(canReuseEmbeddedImage({ pages: [] }, "missing", "image", source, 900000), true);
  assert.equal(canReuseEmbeddedImage({ pages: [] }, "missing", "image", source, 899999), false);
});

test("normalizing a project media library never retains more than 50 standalone assets", () => {
  const raw = Array.from({ length: 55 }, (_, index) =>
    image("stored-" + index, "Stored " + index, "Unsorted", "https://cdn.example.test/stored-" + index + ".webp")
  );
  const normalized = normalizeMediaLibraryAssets(raw);
  assert.equal(normalized.length, 50);
  assert.equal(normalized[0].id, "stored-0");
  assert.equal(normalized[49].id, "stored-49");
});


test("video/audio URL validators enforce the supported HTTPS extension matrix", () => {
  for (const extension of ["mp4", "webm", "ogv", "mov", "m4v"]) {
    assert.ok(safeVideoUrl("https://cdn.example.test/video." + extension + "?token=ok"), extension);
  }
  for (const extension of ["mp3", "m4a", "aac", "wav", "ogg", "oga", "opus", "flac"]) {
    assert.ok(safeAudioUrl("https://cdn.example.test/audio." + extension + "#play"), extension);
  }
  assert.equal(safeVideoUrl("https://cdn.example.test/video.avi"), "");
  assert.equal(safeVideoUrl("https://cdn.example.test/video.mkv"), "");
  assert.equal(safeVideoUrl("https://cdn.example.test/video"), "");
  assert.equal(safeAudioUrl("https://cdn.example.test/audio.wma"), "");
  assert.equal(safeAudioUrl("https://cdn.example.test/audio.aiff"), "");
  assert.equal(safeAudioUrl("https://cdn.example.test/audio"), "");
  for (const unsafe of [
    "http://cdn.example.test/video.mp4",
    "javascript:alert(1)",
    "https://user:pass@cdn.example.test/video.mp4",
    "https://" + "a".repeat(2050) + ".mp4"
  ]) {
    assert.equal(safeVideoUrl(unsafe), "");
    assert.equal(safeAudioUrl(unsafe), "");
  }
  assert.equal(safeMediaUrl("https://cdn.example.test/media"), "https://cdn.example.test/media");
  assert.ok(safeVideoCaptionsUrl("https://cdn.example.test/captions.vtt"));
  assert.equal(safeVideoCaptionsUrl("https://cdn.example.test/captions.srt"), "");
});

test("Media Library rejects unsupported video/audio assets before catalog insertion", () => {
  assert.equal(normalizeMediaAsset({ id: "bad-video", name: "Bad", type: "video", source: "https://cdn.example.test/movie.mkv" }), null);
  assert.equal(normalizeMediaAsset({ id: "bad-audio", name: "Bad", type: "audio", source: "https://cdn.example.test/song.wma" }), null);
  assert.equal(normalizeMediaAsset({ id: "good-video", name: "Good", type: "video", source: "https://cdn.example.test/movie.webm" })?.type, "video");
  assert.equal(normalizeMediaAsset({ id: "good-audio", name: "Good", type: "audio", source: "https://cdn.example.test/song.flac" })?.type, "audio");
});


test("video and audio URL fields explain the accepted HTTPS format matrix", () => {
  assert.ok(websiteStudioSource.includes("Use an HTTPS video URL ending in .mp4, .webm, .ogv, .mov or .m4v without credentials."));
  assert.ok(websiteStudioSource.includes("Use an HTTPS audio URL ending in .mp3, .m4a, .aac, .wav, .ogg, .oga, .opus or .flac without credentials."));
  assert.ok(websiteStudioSource.includes("Use a valid HTTPS WebVTT (.vtt) captions URL."));
});

test("media rights warning matrix covers unknown, pending and client-provided assets", () => {
  const auditStart = websiteStudioSource.indexOf("const unverifiedRights = mediaAssets.filter");
  assert.notEqual(auditStart, -1);
  const audit = websiteStudioSource.slice(auditStart, auditStart + 1800);
  assert.match(audit, /\["unknown", "permission-pending", "client-provided"\]/);
  assert.match(audit, /unverified or pending usage rights/);
  assert.match(audit, /Confirm ownership\/permission and record required attribution/);
  assert.match(audit, /"Media Rights"/);
});

test("media rights audit requires attribution for all CC-BY variants and license terms for licensed assets", () => {
  const auditStart = websiteStudioSource.indexOf("const missingAttribution = mediaAssets.filter");
  assert.notEqual(auditStart, -1);
  const audit = websiteStudioSource.slice(auditStart, auditStart + 1100);
  assert.match(audit, /asset\.rightsStatus\.startsWith\("cc-by"\) && !asset\.attribution/);
  assert.match(audit, /Creative Commons BY asset\(s\) are missing required creator attribution/);
  assert.match(audit, /asset\.rightsStatus === "licensed" && !asset\.licenseUrl/);
  assert.match(audit, /licensed asset\(s\) have no license terms URL recorded/);
});

test("rights metadata save blocks incomplete CC-BY and licensed records before project mutation", () => {
  const saveStart = websiteStudioSource.indexOf("const saveSelectedMediaMetadata = () =>");
  const saveEnd = websiteStudioSource.indexOf("const deleteSelectedMediaAsset", saveStart);
  assert.ok(saveStart >= 0 && saveEnd > saveStart);
  const save = websiteStudioSource.slice(saveStart, saveEnd);
  assert.ok(save.indexOf('mediaRightsDraft.startsWith("cc-by")') < save.indexOf("updateMediaAssetMetadataInWebsite"));
  assert.ok(save.indexOf('mediaRightsDraft === "licensed"') < save.indexOf("updateMediaAssetMetadataInWebsite"));
  assert.match(save, /setMessage\("Media ownership, license and attribution details saved to this project\."/);
});

test("rights status and metadata controls expose all supported license choices and bounded fields", () => {
  const uiStart = websiteStudioSource.indexOf('aria-label="Media rights status"');
  const uiEnd = websiteStudioSource.indexOf("saveSelectedMediaMetadata", uiStart);
  assert.ok(uiStart >= 0 && uiEnd > uiStart);
  const ui = websiteStudioSource.slice(uiStart, uiEnd);
  for (const status of ["unknown", "original", "owned", "public-domain", "cc0", "cc-by", "cc-by-sa", "cc-by-nc", "cc-by-nd", "cc-by-nc-sa", "cc-by-nc-nd", "licensed", "client-provided", "permission-pending"]) {
    assert.ok(ui.includes('value="' + status + '"'), "missing rights status option: " + status);
  }
  assert.match(ui, /aria-label="Media attribution"/);
  assert.match(ui, /aria-label="Media license URL"/);
  assert.match(ui, /aria-label="Original media source URL"/);
});


test("orphan cleanup retains every media asset still referenced by pages, sections, favicon, fonts and library", () => {
  const hero = "https://cdn.example.test/hero.webp";
  const social = "https://cdn.example.test/social.webp";
  const icon = "https://cdn.example.test/icon.webp";
  const video = "https://cdn.example.test/demo.mp4";
  const audio = "https://cdn.example.test/demo.mp3";
  const favicon = "https://cdn.example.test/favicon.webp";
  const fontData = "data:font/woff2;base64,AA==";
  const website = {
    name: "Lifecycle fixture",
    pages: [{ id: "home", title: "Home", socialImageUrl: social, sections: [
      { id: "hero", title: "Hero", image: hero, iconImage: icon, videoUrl: video, audioUrl: audio }
    ] }],
    seo: { faviconUrl: favicon },
    customFonts: [{ id: "font-1", name: "Brand font", dataUrl: fontData }],
    mediaLibraryAssets: [image("library-1", "Library image")],
    mediaFolders: {}, mediaMetadata: {}, theme: {}
  };
  const catalog = collectWebsiteMediaAssets(website);
  const liveIds = new Set(catalog.map(asset => asset.id));
  assert.equal(catalog.length, 8);
  for (const source of [hero, social, icon, video, audio, favicon, fontData, website.mediaLibraryAssets[0].source]) {
    assert.ok(catalog.some(asset => asset.source === source), "retained referenced source: " + source);
  }
  const heroId = stableMediaId("image", hero);
  const staleId = "orphan-metadata";
  const folders = { [heroId]: "Campaigns", [staleId]: "Old folder" };
  const metadata = {
    [heroId]: { rightsStatus: "owned", attribution: "Owner" },
    [staleId]: { rightsStatus: "cc-by", attribution: "Old creator" }
  };
  assert.deepEqual(pruneMediaFolderAssignments(folders, catalog), { [heroId]: "Campaigns" });
  assert.deepEqual(pruneMediaMetadataAssignments(metadata, catalog), {
    [heroId]: { rightsStatus: "owned", attribution: "Owner" }
  });
  assert.equal(collectWebsiteMediaAssets(website).length, 8);
});

test("private backup round-trip preserves referenced media, rights metadata and original manifest before orphan pruning", async () => {
  const { serializeWebsiteProjectBackup, parseWebsiteProjectBackup } =
    await import("../src/studio/website-project-backup.js");
  const source = "data:image/webp;base64,AQID";
  const id = stableMediaId("image", source);
  const manifest = [
    "MEDIA RIGHTS & ATTRIBUTION RECORD", "",
    "Asset ID: " + id, "Asset: Backup hero", "Type: image",
    "Rights status: cc-by", "Attribution: Backup creator",
    "License terms: https://creativecommons.org/licenses/by/4.0/", ""
  ].join("\n");
  const project = {
    projectId: "project-backup-1",
    pages: [{ id: "home", title: "Home", sections: [{ id: "hero", image: source }] }],
    mediaLibraryAssets: [{ id, name: "Backup hero", type: "image", source, folder: "Brand", alt: "Hero" }],
    mediaFolders: { [id]: "Brand", orphan: "Stale" },
    mediaMetadata: {
      [id]: { rightsStatus: "cc-by", attribution: "Backup creator", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" },
      orphan: { rightsStatus: "owned" }
    },
    importedMediaRightsManifest: manifest,
    seo: {}, customFonts: [], theme: {}
  };
  const restored = parseWebsiteProjectBackup(serializeWebsiteProjectBackup(project));
  assert.deepEqual(restored, project);
  const normalizedAssets = normalizeMediaLibraryAssets(restored.mediaLibraryAssets);
  const catalog = collectWebsiteMediaAssets({ ...restored, mediaLibraryAssets: normalizedAssets });
  const liveFolders = pruneMediaFolderAssignments(restored.mediaFolders, catalog);
  const liveMetadata = pruneMediaMetadataAssignments(restored.mediaMetadata, catalog);
  assert.equal(catalog.some(asset => asset.source === source), true);
  assert.deepEqual(liveFolders, { [id]: "Brand" });
  assert.deepEqual(liveMetadata, {
    [id]: { rightsStatus: "cc-by", attribution: "Backup creator", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }
  });
  assert.equal(restored.importedMediaRightsManifest, manifest);
});
