import test from "node:test";
import assert from "node:assert/strict";
import { clearOwnerCredentialsOnPlatformSessionChange } from "../src/studio/owner-credential-session-boundary.js";

test("platform token refresh for the same user preserves the Website Studio owner session", () => {
  let clears = 0;
  const active = clearOwnerCredentialsOnPlatformSessionChange("user-a", "user-a", () => { clears += 1; });
  assert.equal(active, "user-a");
  assert.equal(clears, 0);
});

test("platform sign-out clears all in-memory Website Studio Owner Keys", () => {
  let clears = 0;
  const active = clearOwnerCredentialsOnPlatformSessionChange("user-a", null, () => { clears += 1; });
  assert.equal(active, null);
  assert.equal(clears, 1);
});

test("switching platform accounts clears all in-memory Website Studio Owner Keys", () => {
  let clears = 0;
  const active = clearOwnerCredentialsOnPlatformSessionChange("user-a", "user-b", () => { clears += 1; });
  assert.equal(active, "user-b");
  assert.equal(clears, 1);
});

test("initial anonymous state does not trigger a redundant credential clear", () => {
  let clears = 0;
  const active = clearOwnerCredentialsOnPlatformSessionChange(null, null, () => { clears += 1; });
  assert.equal(active, null);
  assert.equal(clears, 0);
});

test("credential boundary requires a clear function", () => {
  assert.throws(() => clearOwnerCredentialsOnPlatformSessionChange("user-a", null), /clear function/);
});
