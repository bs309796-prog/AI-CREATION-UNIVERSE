import test from "node:test";
import assert from "node:assert/strict";
import {
  stripOwnerCredential,
  stripCloudProjectCredentials,
  stripVersionHistoryCredentials,
  stripSavedProjectCredentials
} from "../src/studio/owner-credential-persistence.js";

const OWNER_KEY = "A".repeat(48);
const PROJECT = {
  projectId: "11111111-1111-4111-8111-111111111111",
  ownerKey: OWNER_KEY,
  name: "Saved site",
  pages: [{ id: "home", content: "Keep this content" }]
};

test("local project projection removes Owner Key without mutating project data", () => {
  const safe = stripOwnerCredential(PROJECT);
  assert.equal(Object.hasOwn(safe, "ownerKey"), false);
  assert.equal(safe.projectId, PROJECT.projectId);
  assert.deepEqual(safe.pages, PROJECT.pages);
  assert.equal(PROJECT.ownerKey, OWNER_KEY);
});

test("cloud directory projection removes Owner Keys and preserves shortcuts", () => {
  const entries = [
    { projectId: PROJECT.projectId, ownerKey: OWNER_KEY, projectName: "Saved site" },
    { projectId: "22222222-2222-4222-8222-222222222222", ownerKey: OWNER_KEY, projectName: "Other site" }
  ];
  const safe = stripCloudProjectCredentials(entries);
  assert.equal(safe.length, 2);
  assert.equal(safe[0].projectId, PROJECT.projectId);
  assert.equal(safe[0].projectName, "Saved site");
  assert.equal(Object.hasOwn(safe[0], "ownerKey"), false);
  assert.equal(entries[0].ownerKey, OWNER_KEY);
});

test("version history projection removes credentials from every project snapshot", () => {
  const history = [
    { version: 1, savedAt: "2026-12-13T00:00:00.000Z", project: PROJECT },
    { version: 2, savedAt: "2026-12-13T00:01:00.000Z", project: { ...PROJECT, name: "Updated" } }
  ];
  const safe = stripVersionHistoryCredentials(history);
  assert.equal(safe.length, 2);
  assert.equal(safe[0].project.projectId, PROJECT.projectId);
  assert.equal(safe[0].project.name, "Saved site");
  assert.equal(Object.hasOwn(safe[0].project, "ownerKey"), false);
  assert.equal(Object.hasOwn(safe[1].project, "ownerKey"), false);
  assert.equal(history[0].project.ownerKey, OWNER_KEY);
});

test("persistence projections handle malformed collections safely", () => {
  assert.deepEqual(stripCloudProjectCredentials(null), []);
  assert.deepEqual(stripVersionHistoryCredentials({}), []);
  assert.throws(() => stripOwnerCredential(null), /project object/);
});

test("saved project collection projection removes keys from every project", () => {
  const source = { First: PROJECT, Second: { ...PROJECT, projectId: "22222222-2222-4222-8222-222222222222" } };
  const safe = stripSavedProjectCredentials(source);
  assert.deepEqual(Object.keys(safe), ["First", "Second"]);
  assert.equal(Object.hasOwn(safe.First, "ownerKey"), false);
  assert.equal(Object.hasOwn(safe.Second, "ownerKey"), false);
  assert.equal(safe.First.projectId, PROJECT.projectId);
  assert.equal(source.First.ownerKey, OWNER_KEY);
  assert.deepEqual(stripSavedProjectCredentials(null), {});
});
