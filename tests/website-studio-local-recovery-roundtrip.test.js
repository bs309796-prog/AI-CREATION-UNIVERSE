import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CURRENT_WEBSITE_STORAGE_KEY,
  persistCurrentWebsite,
  restoreCurrentWebsite
} from "../src/studio/website-autosave.js";
import {
  serializeWebsiteProjectBackup,
  parseWebsiteProjectBackup,
  MAX_WEBSITE_PROJECT_BACKUP_BYTES,
  WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION
} from "../src/studio/website-project-backup.js";

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values
  };
}

const completeProject = {
  schemaVersion: WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION,
  projectId: "7a7b7c7d-7e7f-4a80-9182-838485868788",
  ownerKey: "A".repeat(43),
  name: "Local recovery round-trip",
  theme: { colors: { primary: "#123456" }, spacing: { section: 64 } },
  seo: { title: "Recovery SEO", description: "Preserve nested metadata" },
  customCode: { html: "<main>Saved</main>", css: "main{color:#123456}", js: "window.saved=true" },
  mediaLibraryAssets: [{ id: "asset-1", url: "https://example.test/asset.webp", alt: "Brand asset" }],
  pages: [{ id: "home", title: "Home", sections: [{ id: "hero", type: "hero", content: { title: "Nested saved title" } }] }]
};

test("local persistence strips Owner Key while session migration preserves private JSON recovery", () => {
  const device = storage();
  let migratedCredential = null;
  assert.equal(persistCurrentWebsite(device, completeProject), true);
  assert.equal(JSON.parse(device.getItem(CURRENT_WEBSITE_STORAGE_KEY)).ownerKey, undefined);
  const restored = restoreCurrentWebsite(
    device,
    value => structuredClone(value),
    () => ({ projectId: "fallback" }),
    undefined,
    (projectId, ownerKey) => { migratedCredential = { projectId, ownerKey }; }
  );
  const expectedLocalProject = { ...completeProject };
  delete expectedLocalProject.ownerKey;
  assert.deepEqual(restored, expectedLocalProject);
  assert.equal(migratedCredential, null, "new sanitized autosaves do not need a legacy migration");
  assert.notStrictEqual(restored, completeProject);

  const backupText = serializeWebsiteProjectBackup({ ...restored, ownerKey: completeProject.ownerKey });
  const imported = parseWebsiteProjectBackup(backupText);
  assert.deepEqual(imported, completeProject);
  assert.equal(imported.projectId, completeProject.projectId);
  assert.equal(imported.ownerKey, completeProject.ownerKey);
});

test("corrupt local recovery uses fallback without overwriting the damaged source", () => {
  const damaged = "{not-json";
  const device = storage({ [CURRENT_WEBSITE_STORAGE_KEY]: damaged });
  const errors = [];
  const fallback = { projectId: "safe-starter", pages: [{ id: "home", sections: [] }] };
  const restored = restoreCurrentWebsite(device, value => value, () => fallback, error => errors.push(error));
  assert.strictEqual(restored, fallback);
  assert.equal(device.getItem(CURRENT_WEBSITE_STORAGE_KEY), damaged);
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof SyntaxError);
});

test("unsupported backup schema and oversized imports are rejected before editor replacement", async () => {
  const unsupported = JSON.stringify({ ...completeProject, schemaVersion: WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION + 1 });
  assert.throws(() => parseWebsiteProjectBackup(unsupported), /unsupported schema version/);
  assert.equal(MAX_WEBSITE_PROJECT_BACKUP_BYTES, 10 * 1024 * 1024);

  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const importProject =");
  const end = source.indexOf("const importExistingHTML =", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  const sizeCheck = handler.indexOf("file.size > MAX_WEBSITE_PROJECT_BACKUP_BYTES");
  const parse = handler.indexOf("parseWebsiteProjectBackup(await file.text())");
  const replace = handler.indexOf("replaceWebsiteAndResetHistory(imported)");
  assert.ok(sizeCheck >= 0 && parse > sizeCheck && replace > parse);
});

test("local project loading validates and protects the active project before replacement", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const loadProject =");
  const end = source.indexOf("const downloadProjectJSON =", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  const validate = handler.indexOf("isValidLocalWebsiteProject(saved[choice])");
  const flush = handler.indexOf("flushCurrentWebsiteBeforeSwitch(");
  const replace = handler.indexOf("replaceWebsiteAndResetHistory(loaded)");
  assert.ok(validate >= 0 && flush > validate && replace > flush);
  assert.match(handler, /Project switch cancelled because the current changes could not be saved/);
});
