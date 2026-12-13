import test from "node:test";
import assert from "node:assert/strict";
import {
  setOwnerCredential,
  getOwnerCredential,
  clearOwnerCredential,
  clearAllOwnerCredentials,
  hasOwnerCredential
} from "../src/studio/owner-credential-vault.js";

const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";
const KEY_A = "A".repeat(48);
const KEY_B = "B".repeat(48);

test("Owner Key vault stores credentials in memory and isolates Website IDs", () => {
  clearAllOwnerCredentials();
  assert.equal(setOwnerCredential(PROJECT_A, KEY_A), true);
  assert.equal(setOwnerCredential(PROJECT_B, KEY_B), true);
  assert.equal(getOwnerCredential(PROJECT_A), KEY_A);
  assert.equal(getOwnerCredential(PROJECT_B), KEY_B);
  assert.equal(hasOwnerCredential(PROJECT_A), true);
});

test("Owner Key vault replaces and clears only the selected Website credential", () => {
  clearAllOwnerCredentials();
  setOwnerCredential(PROJECT_A, KEY_A);
  setOwnerCredential(PROJECT_B, KEY_B);
  setOwnerCredential(PROJECT_A, KEY_B);
  assert.equal(getOwnerCredential(PROJECT_A), KEY_B);
  assert.equal(clearOwnerCredential(PROJECT_A), true);
  assert.equal(clearOwnerCredential(PROJECT_A), false);
  assert.equal(getOwnerCredential(PROJECT_A), "");
  assert.equal(getOwnerCredential(PROJECT_B), KEY_B);
  assert.equal(hasOwnerCredential(PROJECT_A), false);
});

test("Owner Key vault rejects malformed project IDs and credential values", () => {
  clearAllOwnerCredentials();
  assert.throws(() => setOwnerCredential("not-a-uuid", KEY_A), /project ID/);
  assert.throws(() => getOwnerCredential(""), /project ID/);
  assert.throws(() => clearOwnerCredential("not-a-uuid"), /project ID/);
  for (const invalid of ["", "short", "X".repeat(65), "contains spaces".padEnd(48, "x"), null, 123]) {
    assert.throws(() => setOwnerCredential(PROJECT_A, invalid), /Owner Key/);
  }
  assert.equal(getOwnerCredential(PROJECT_A), "");
});

test("Owner Key vault can clear all credentials at a session boundary", () => {
  clearAllOwnerCredentials();
  setOwnerCredential(PROJECT_A, KEY_A);
  setOwnerCredential(PROJECT_B, KEY_B);
  clearAllOwnerCredentials();
  assert.equal(getOwnerCredential(PROJECT_A), "");
  assert.equal(getOwnerCredential(PROJECT_B), "");
});
