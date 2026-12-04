import test from "node:test";
import assert from "node:assert/strict";
import { persistWebsiteSnapshot } from "../src/studio/website-project-storage.js";

test("current project snapshot is serialized and persisted", () => {
  const values = new Map();
  const storage = { setItem: (key, value) => values.set(key, value) };
  const project = { projectId: "project-1", pages: [{ title: "Home" }] };
  assert.deepEqual(persistWebsiteSnapshot(storage, "current", project), { ok: true, reason: "", error: null });
  assert.deepEqual(JSON.parse(values.get("current")), project);
});

test("quota failures are reported without overwriting the previous snapshot", () => {
  const values = new Map([["current", "previous-valid-snapshot"]]);
  const storage = {
    setItem(key, value) {
      if (key === "current") {
        const error = new Error("Storage full");
        error.name = "QuotaExceededError";
        throw error;
      }
      values.set(key, value);
    }
  };
  const result = persistWebsiteSnapshot(storage, "current", { pages: [] });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "quota");
  assert.equal(values.get("current"), "previous-valid-snapshot");
});

test("unavailable storage and serialization errors fail safely", () => {
  assert.equal(persistWebsiteSnapshot(null, "current", {}).reason, "unavailable");
  const circular = {};
  circular.self = circular;
  const result = persistWebsiteSnapshot({ setItem() {} }, "current", circular);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unavailable");
});
