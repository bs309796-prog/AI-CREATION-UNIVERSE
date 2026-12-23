import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCloudProjectDirectory, upsertCloudProjectDirectory } from "../src/studio/cloud-project-directory.js";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const KEY = "S".repeat(48);
const safeUrl = value => value.startsWith("https://") ? value : "";

test("cloud directory strips legacy Owner Keys and stores metadata only", () => {
  const entries = normalizeCloudProjectDirectory([{
    projectId: ID_A, ownerKey: KEY, projectName: "Alpha", websiteName: "Alpha Site",
    publishedUrl: "https://alpha.example", updatedAt: "2026-12-23T00:00:00.000Z"
  }], safeUrl);
  assert.deepEqual(entries, [{
    projectId: ID_A, projectName: "Alpha", websiteName: "Alpha Site",
    publishedUrl: "https://alpha.example", updatedAt: "2026-12-23T00:00:00.000Z"
  }]);
  assert.equal("ownerKey" in entries[0], false);
});

test("cloud directory rejects malformed IDs, duplicate IDs and unsafe published URLs", () => {
  const entries = normalizeCloudProjectDirectory([
    { projectId: "bad-id", ownerKey: KEY },
    { projectId: ID_A, projectName: "First", publishedUrl: "javascript:alert(1)" },
    { projectId: ID_A, projectName: "Duplicate" },
    { projectId: ID_B, projectName: "Second" }
  ], safeUrl);
  assert.deepEqual(entries.map(item => item.projectId), [ID_A, ID_B]);
  assert.equal(entries[0].projectName, "First");
  assert.equal(entries[0].publishedUrl, "");
});

test("cloud directory upsert preserves Website ID identity and updates metadata without credentials", () => {
  const first = upsertCloudProjectDirectory([], {
    projectId: ID_A, ownerKey: KEY, name: "Alpha", publishedUrl: "https://alpha.example"
  }, "Alpha Project", safeUrl, "2026-12-23T10:00:00.000Z");
  const next = upsertCloudProjectDirectory(first, {
    projectId: ID_A, ownerKey: KEY, name: "Renamed Alpha", publishedUrl: ""
  }, "Renamed Project", safeUrl, "2026-12-23T11:00:00.000Z");
  assert.equal(next.length, 1);
  assert.equal(next[0].projectId, ID_A);
  assert.equal(next[0].projectName, "Renamed Project");
  assert.equal(next[0].websiteName, "Renamed Alpha");
  assert.equal(next[0].publishedUrl, "");
  assert.equal("ownerKey" in next[0], false);
});

test("cloud directory is capped at 50 entries and newest upsert stays first", () => {
  const items = Array.from({ length: 55 }, (_, i) => ({
    projectId: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    projectName: `Project ${i + 1}`
  }));
  const capped = normalizeCloudProjectDirectory(items, safeUrl);
  assert.equal(capped.length, 50);
  const updated = upsertCloudProjectDirectory(capped, {
    projectId: ID_B, name: "Newest"
  }, "Newest", safeUrl, "2026-12-23T12:00:00.000Z");
  assert.equal(updated.length, 50);
  assert.equal(updated[0].projectId, ID_B);
});
