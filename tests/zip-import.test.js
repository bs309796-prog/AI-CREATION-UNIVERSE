import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeWebsiteZipPath,
  resolveWebsiteZipReference,
  validateWebsiteZipEntries
} from "../src/studio/zip-import.js";

const entry = (name, size = 10, extra = {}) => ({
  name, uncompressedSize: size, ...extra
});

test("ZIP path normalization accepts nested relative paths and rejects traversal", () => {
  assert.equal(normalizeWebsiteZipPath("site/assets/hero.webp"), "site/assets/hero.webp");
  for (const path of ["../secret.txt", "site/../../secret.txt", "/absolute.html", "C:/secret.html", "site\\secret.html", "site/%2e%2e/secret.html", "site/%2fsecret.html"]) {
    assert.throws(() => normalizeWebsiteZipPath(path), /unsafe|traversal|invalid/i, path);
  }
});

test("local asset references resolve inside archive root only", () => {
  assert.equal(resolveWebsiteZipReference("pages/index.html", "../assets/hero.webp"), "assets/hero.webp");
  assert.equal(resolveWebsiteZipReference("index.html", "../secret.webp"), "");
  assert.equal(resolveWebsiteZipReference("index.html", "https://cdn.example.com/hero.webp"), "");
  assert.equal(resolveWebsiteZipReference("index.html", "javascript:alert(1)"), "");
  assert.equal(resolveWebsiteZipReference("index.html", "assets/hero.webp?v=2#preview"), "assets/hero.webp");
});

test("ZIP validation accepts one HTML entry with CSS and raster assets", () => {
  const result = validateWebsiteZipEntries([
    entry("index.html", 100),
    entry("css/site.css", 200),
    entry("images/hero.webp", 300),
    entry("__MACOSX/._index.html", 12)
  ]);
  assert.equal(result.htmlPath, "index.html");
  assert.equal(result.files.length, 3);
  assert.equal(result.totalUncompressedBytes, 600);
});

test("ZIP validation rejects missing or multiple HTML entry files", () => {
  assert.throws(() => validateWebsiteZipEntries([entry("site.css")]), /one HTML entry/i);
  assert.throws(() => validateWebsiteZipEntries([entry("index.html"), entry("about.html")]), /one entry HTML/i);
});

test("ZIP validation rejects unsupported files and duplicate case-insensitive paths", () => {
  assert.throws(() => validateWebsiteZipEntries([entry("index.html"), entry("script.js")]), /Unsupported file type/i);
  assert.throws(() => validateWebsiteZipEntries([entry("index.html"), entry("Images/Hero.webp"), entry("images/hero.webp")]), /duplicate/i);
});

test("ZIP validation rejects symbolic links and unsafe paths", () => {
  assert.throws(() => validateWebsiteZipEntries([entry("index.html"), entry("assets/secret.webp", 10, { unixPermissions: 0o120777 })]), /symbolic link/i);
  assert.throws(() => validateWebsiteZipEntries([entry("../index.html")]), /unsafe|traversal/i);
});

test("ZIP validation enforces per-file, total uncompressed and entry-count limits", () => {
  assert.throws(() => validateWebsiteZipEntries([entry("index.html", 6 * 1024 * 1024)]), /per-file limit/i);
  assert.throws(() => validateWebsiteZipEntries([entry("index.html", 4 * 1024 * 1024), entry("assets/a.webp", 4 * 1024 * 1024), entry("assets/b.webp", 4 * 1024 * 1024)]), /10 MB safety/i);
  const many = [entry("index.html")];
  for (let i = 0; i < 100; i += 1) many.push(entry(`assets/${i}.png`));
  assert.throws(() => validateWebsiteZipEntries(many), /more than 100 entries/i);
});

test("ZIP validation rejects symbolic links with octal string permission metadata", () => {
  assert.throws(() => validateWebsiteZipEntries([
    entry("index.html"),
    entry("assets/link.webp", 10, { unixPermissions: "120777" })
  ]), /symbolic link/i);
});

test("ZIP validation counts directory entries against the archive entry cap", () => {
  const manyDirectories = [entry("index.html")];
  for (let i = 0; i < 100; i += 1) manyDirectories.push({ name: `folder-${i}/`, dir: true, uncompressedSize: 0 });
  assert.throws(() => validateWebsiteZipEntries(manyDirectories), /more than 100 entries/i);
});
