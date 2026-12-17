import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validatePrivateProjectBackupIdentity } from "../src/studio/private-project-backup.js";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("private project backup import enforces size and original identity before restore", () => {
  const start = source.indexOf("const importProject = async (event) =>");
  const end = source.indexOf("\n  const ", start + 1);
  assert.ok(start >= 0 && end > start, "private project import handler must exist");
  const handler = source.slice(start, end);
  const sizeGuard = handler.indexOf("file.size > 10 * 1024 * 1024");
  const readFile = handler.indexOf("await file.text()");
  const identityGuard = handler.indexOf("validatePrivateProjectBackupIdentity(rawProject)");
  const normalize = handler.indexOf("const imported = normalizeWebsite(");
  assert.ok(sizeGuard >= 0 && readFile > sizeGuard, "size limit must be checked before reading file");
  assert.ok(identityGuard > readFile && normalize > identityGuard, "project identity must be validated before normalization and replacement");
  assert.match(handler, /backupProjectId[\s\S]*?backupOwnerKey/);
});

test("backup import never trusts hosting provider state from an unauthenticated file", () => {
  const start = source.indexOf("const importProject = async (event) =>");
  const end = source.indexOf("\n  const ", start + 1);
  const handler = source.slice(start, end);
  assert.match(handler, /cloudProjectAction\("load", \{\}, \{[\s\S]*?projectId: backupProjectId,[\s\S]*?ownerKey: backupOwnerKey/);
  assert.match(handler, /hostingProvider: trustedCloudProject\?\.hostingProvider \|\| "pages"/);
  assert.match(handler, /sharedDomain: trustedCloudProject \? trustedCloudProject\.sharedDomain \|\| null : null/);
  assert.match(handler, /status: "pending"/);
  assert.match(handler, /Saved hosting\/domain status was not trusted/);
});

test("failed or invalid private backup import cannot replace the active project", () => {
  const start = source.indexOf("const importProject = async (event) =>");
  const end = source.indexOf("\n  const ", start + 1);
  const handler = source.slice(start, end);
  const replace = handler.indexOf("replaceWebsiteAndResetHistory(imported)");
  const catchStart = handler.indexOf("} catch (error) {");
  assert.ok(replace > handler.indexOf("const imported = normalizeWebsite("), "active project replacement must follow successful normalization");
  assert.ok(catchStart > replace, "catch must follow the guarded replacement path");
  const catchBlock = handler.slice(catchStart);
  assert.doesNotMatch(catchBlock, /replaceWebsiteAndResetHistory\(|setWebsite\(/);
});


test("private backup identity validator accepts only a valid original UUID and Owner Key", () => {
  const valid = {
    projectId: "123e4567-e89b-42d3-a456-426614174000",
    ownerKey: "A".repeat(43)
  };
  assert.deepEqual(validatePrivateProjectBackupIdentity(valid), valid);
  for (const invalid of [
    null,
    [],
    { ...valid, projectId: "not-a-uuid" },
    { ...valid, projectId: "123e4567-e89b-12d3-a456-426614174000" },
    { ...valid, ownerKey: "" },
    { ...valid, ownerKey: "short" },
    { ...valid, ownerKey: "contains.invalid.characters!".repeat(2) },
    { projectId: valid.projectId }
  ]) {
    assert.throws(() => validatePrivateProjectBackupIdentity(invalid), /No replacement key was created/);
  }
});
