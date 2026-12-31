import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  serializeWebsiteProjectBackup,
  parseWebsiteProjectBackup,
  MAX_WEBSITE_PROJECT_BACKUP_BYTES,
  WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION
} from "../src/studio/website-project-backup.js";

const completeProject = {
  projectId: "7a7b7c7d-7e7f-4a80-9182-838485868788",
  ownerKey: "A".repeat(43),
  name: "Round-trip Studio Project",
  header: { brandText: "ACU", showBrand: true, showNavigation: false, sticky: true },
  footer: { text: "Footer metadata", show: true },
  integrations: { supabase: { url: "https://example.supabase.co", anonKey: "public-anon-key" }, rest: { baseUrl: "https://api.example.com/v1" } },
  theme: { background: "#ffffff", surface: "#f3f4f6", text: "#172033", accent: "#6c5ce7", designTokens: { colors: { background: "#ffffff" }, spacing: { section: 65 } } },
  customFonts: [{ id: "font-1", name: "Studio Font", format: "woff2", dataUrl: "data:font/woff2;base64,AAAA" }],
  mediaLibraryAssets: [{ id: "asset-1", type: "image", url: "https://example.com/image.webp", alt: "Studio asset", rightsStatus: "licensed" }],
  mediaFolders: { "asset-1": "Brand" },
  mediaMetadata: { "asset-1": { alt: "Studio asset", attribution: "Owner" } },
  importedMediaRightsManifest: "Original import rights record",
  reusableComponents: [{ id: "component-1", name: "Shared Hero", section: { id: "hero-1", type: "hero", title: "Reusable" } }],
  seo: { title: "SEO title", description: "SEO description", language: "en", faviconUrl: "https://example.com/favicon.png" },
  customCode: { html: "<main>Hi</main>", css: "main{color:#123456}", js: "console.log('private')", react: "export default function App(){return null}" },
  publishedUrl: "https://example.pages.dev",
  hostingProvider: "pages",
  customDomain: { domain: "example.com", status: "verified", providerMetadata: { zone: "zone-1" } },
  sharedDomain: { domain: "site.example.pages.dev", status: "active" },
  pages: [{
    id: "page-1", title: "Home", slug: "index", seoTitle: "Home SEO", seoDescription: "Home page description",
    noIndex: false,
    sections: [{ id: "section-1", type: "hero", title: "Hello", subtitle: "Nested content", items: ["one", "two"], design: { paddingY: 72, radius: 16 }, customData: { nested: { enabled: true } } }]
  }]
};

test("private JSON backup preserves the complete nested project schema exactly", () => {
  const serialized = serializeWebsiteProjectBackup(completeProject);
  assert.equal(typeof serialized, "string");
  assert.deepEqual(parseWebsiteProjectBackup(serialized), completeProject);
});

test("backup serializer does not mutate the editor project", () => {
  const before = structuredClone(completeProject);
  serializeWebsiteProjectBackup(completeProject);
  assert.deepEqual(completeProject, before);
});

test("backup parser rejects non-text, malformed JSON and non-project roots", () => {
  for (const value of [null, {}, 4]) assert.throws(() => parseWebsiteProjectBackup(value));
  for (const value of ["{", "null", "[]", '"project"']) assert.throws(() => parseWebsiteProjectBackup(value));
});

test("parser accepts legacy and current schema versions but rejects unsupported versions", () => {
  assert.equal(parseWebsiteProjectBackup(JSON.stringify({ name: "Legacy" })).name, "Legacy");
  assert.equal(parseWebsiteProjectBackup(JSON.stringify({
    schemaVersion: WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION,
    name: "Current"
  })).name, "Current");
  for (const version of [0, 2, -1, "1", null]) {
    assert.throws(() => parseWebsiteProjectBackup(JSON.stringify({ schemaVersion: version })), /unsupported schema version/);
  }
});

test("private backup size limit is exactly 10 MiB", () => {
  assert.equal(MAX_WEBSITE_PROJECT_BACKUP_BYTES, 10 * 1024 * 1024);
});

test("Website Studio export and import handlers use the shared full-object backup helpers", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{ serializeWebsiteProjectBackup, parseWebsiteProjectBackup, MAX_WEBSITE_PROJECT_BACKUP_BYTES \}/);
  const exportStart = source.indexOf("const downloadProjectJSON =");
  const importStart = source.indexOf("const importProject =");
  assert.ok(exportStart >= 0 && importStart > exportStart);
  const exportHandler = source.slice(exportStart, importStart);
  const importEnd = source.indexOf("const importExistingHTML =", importStart);
  const importHandler = source.slice(importStart, importEnd);
  assert.match(source, /const getPrivateBackupProject = \(\) => \{/);
  assert.match(source, /getOwnerCredential\(website\.projectId\) \|\| website\.ownerKey/);
  assert.match(exportHandler, /serializeWebsiteProjectBackup\(getPrivateBackupProject\(\)\)/);
  assert.match(source, /Verify this Website's original Owner Key before exporting its private recovery backup/);
  assert.match(importHandler, /parseWebsiteProjectBackup\(await file\.text\(\)\)/);
  assert.match(importHandler, /\.\.\.rawProject/);
  assert.match(importHandler, /trustedCloudProject/);
  assert.match(importHandler, /file\.size > MAX_WEBSITE_PROJECT_BACKUP_BYTES/);
  assert.ok(importHandler.indexOf("file.size > MAX_WEBSITE_PROJECT_BACKUP_BYTES") < importHandler.indexOf("parseWebsiteProjectBackup(await file.text())"));
  assert.ok(importHandler.indexOf("parseWebsiteProjectBackup(await file.text())") < importHandler.indexOf("replaceWebsiteAndResetHistory(imported)"));
  assert.match(importHandler, /catch \(error\)/);

});

test("private JSON recovery backup is clearly separated from public ZIP export", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const exportStart = source.indexOf("const exportWebsite = async");
  const exportEnd = source.indexOf("const uploadMediaLibraryAsset =", exportStart);
  assert.ok(exportStart >= 0 && exportEnd > exportStart, "public ZIP export handler must exist");
  const publicZipHandler = source.slice(exportStart, exportEnd);
  assert.match(source, /Export Private JSON/);
  assert.match(source, /private recovery backup/i);
  assert.match(source, /includes the Owner Key/i);
  assert.match(publicZipHandler, /auditWebsite\(website/);
  assert.match(publicZipHandler, /ZIP export blocked: remove the private Website Owner Key or exposed private credentials/);
  assert.match(publicZipHandler, /The exported form contains the public Website ID only; never put your private Owner Key in public files/);
  assert.doesNotMatch(publicZipHandler, /serializeWebsiteProjectBackup\(/);
  assert.doesNotMatch(publicZipHandler, /zip\.file\([^\n]*ownerKey/i);
});
