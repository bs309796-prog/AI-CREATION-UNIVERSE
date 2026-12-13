import test from "node:test";
import assert from "node:assert/strict";
import {
  clearSessionOwnerKeys,
  forgetSessionOwnerKey,
  getSessionOwnerKey,
  isValidOwnerIdentity,
  rememberSessionOwnerKey,
  restoreSessionOwnerKey,
  stripOwnerKeysForPersistence
} from "../src/studio/session-owner-key-vault.js";

const projectId = "123e4567-e89b-42d3-a456-426614174000";
const ownerKey = "A".repeat(48);

test("session vault accepts only valid project identities and keys", () => {
  clearSessionOwnerKeys();
  assert.equal(rememberSessionOwnerKey(projectId, ownerKey), true);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
  assert.equal(isValidOwnerIdentity("not-a-project", ownerKey), false);
  assert.equal(rememberSessionOwnerKey(projectId, "short"), false);
  assert.equal(getSessionOwnerKey(projectId), ownerKey);
});

test("session credentials are scoped to the exact project and can be cleared", () => {
  clearSessionOwnerKeys();
  rememberSessionOwnerKey(projectId, ownerKey);
  assert.equal(getSessionOwnerKey("123e4567-e89b-42d3-a456-426614174001"), "");
  assert.equal(forgetSessionOwnerKey(projectId), true);
  assert.equal(getSessionOwnerKey(projectId), "");
  assert.equal(forgetSessionOwnerKey(projectId), false);
});

test("persistence sanitizer removes Owner Keys recursively without mutating input", () => {
  const source = {
    projectId,
    ownerKey,
    pages: [{ id: "home", ownerKey, content: "safe" }],
    history: [{ project: { projectId, ownerKey } }],
    list: [null, "text", 3]
  };
  const clean = stripOwnerKeysForPersistence(source);
  assert.equal(clean.ownerKey, undefined);
  assert.equal(clean.pages[0].ownerKey, undefined);
  assert.equal(clean.history[0].project.ownerKey, undefined);
  assert.deepEqual(clean.list, source.list);
  assert.equal(source.ownerKey, ownerKey);
  assert.equal(source.pages[0].ownerKey, ownerKey);
});

test("restoration only rehydrates a credential already present in this runtime session", () => {
  clearSessionOwnerKeys();
  const persisted = { projectId, name: "Demo" };
  assert.equal(restoreSessionOwnerKey(persisted).ownerKey, "");
  rememberSessionOwnerKey(projectId, ownerKey);
  assert.equal(restoreSessionOwnerKey(persisted).ownerKey, ownerKey);
  assert.deepEqual(persisted, { projectId, name: "Demo" });
});

test("clearing the runtime vault invalidates all restored credentials", () => {
  rememberSessionOwnerKey(projectId, ownerKey);
  clearSessionOwnerKeys();
  assert.equal(getSessionOwnerKey(projectId), "");
  assert.equal(restoreSessionOwnerKey({ projectId }).ownerKey, "");
});
