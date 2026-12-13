import test from "node:test";
import assert from "node:assert/strict";
import { loadCloudProjectWithSessionCredential } from "../src/studio/cloud-project-session-load.js";

const PROJECT_ID = "55555555-5555-4555-8555-555555555555";
const OWNER_KEY = "C".repeat(48);

test("cloud shortcut load refuses to call the API without a verified session key", async () => {
  let calls = 0;
  await assert.rejects(
    loadCloudProjectWithSessionCredential({
      projectId: PROJECT_ID,
      getCredential: () => "",
      loadProject: async () => { calls++; return {}; },
      normalizeProject: value => value
    }),
    /Verify this Website Owner Key/
  );
  assert.equal(calls, 0);
});

test("cloud shortcut load uses the exact project's session key and strips it from returned editor state", async () => {
  let received;
  const result = await loadCloudProjectWithSessionCredential({
    projectId: PROJECT_ID,
    getCredential: id => id === PROJECT_ID ? OWNER_KEY : "",
    loadProject: async (id, key) => {
      received = { id, key };
      return { success: true, project: { name: "Private site", pages: [], ownerKey: "must-not-survive" }, version: 4 };
    },
    normalizeProject: value => value
  });
  assert.deepEqual(received, { id: PROJECT_ID, key: OWNER_KEY });
  assert.equal(result.project.ownerKey, "");
  assert.equal(result.project.projectId, PROJECT_ID);
  assert.equal(result.data.version, 4);
});

test("cloud shortcut load rejects a malformed API response without returning project state", async () => {
  await assert.rejects(
    loadCloudProjectWithSessionCredential({
      projectId: PROJECT_ID,
      getCredential: () => OWNER_KEY,
      loadProject: async () => ({ success: false }),
      normalizeProject: value => value
    }),
    /response was invalid/
  );
});
