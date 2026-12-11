import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const studio = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../src/managed-projects/nexus-esports.json", import.meta.url), "utf8"));

test("Website Studio renders Nexus from the managed-application manifest", () => {
  assert.match(studio, /import nexusManagedProject from ["']\.\/managed-projects\/nexus-esports\.json["']/);
  assert.match(studio, /<strong>\{nexusManagedProject\.name\}<\/strong>/);
  assert.match(studio, /href=\{nexusManagedProject\.deployment\.previewUrl\}/);
  assert.match(studio, /nexusManagedProject\.parentPlatform/);
  assert.match(studio, /nexusManagedProject\.parentModule/);
});

test("Website Studio does not expose unsupported Nexus editing or publishing actions", () => {
  assert.equal(manifest.projectType, "managed-application");
  assert.equal(manifest.capabilities.openPreview, true);
  assert.equal(manifest.capabilities.publishUpdate, false);
  assert.equal(manifest.capabilities.editAsStaticWebsite, false);
  assert.match(studio, /Standalone Preview is available; production publishing remains disabled\./);
  assert.doesNotMatch(studio, /nexusManagedProject\.capabilities\.publishUpdate\s*\?\s*<button/);
});

test("Nexus remains an isolated child application with production disabled", () => {
  assert.equal(manifest.parentModule, "Website Studio");
  assert.equal(manifest.relationship, "website-studio-child-project");
  assert.equal(manifest.deployment.productionEnabled, false);
  assert.equal(manifest.deployment.productionUrl, null);
  assert.equal(manifest.safeguards.usesAcuProductionDatabase, false);
  assert.equal(manifest.safeguards.sharesAcuRuntime, false);
});
