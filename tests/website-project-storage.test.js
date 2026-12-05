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

import { parseWebsiteHistory } from "../src/studio/website-project-storage.js";

test("history parser keeps valid restore points and skips damaged entries", () => {
  const valid = { version: 2, savedAt: "2026-12-04T05:00:00.000Z", project: { pages: [{ title: "Home" }] } };
  const result = parseWebsiteHistory(JSON.stringify([
    null,
    { version: "3", savedAt: "bad-date", project: {} },
    valid
  ]));
  assert.deepEqual(result.entries, [valid]);
  assert.equal(result.invalidCount, 2);
  assert.equal(result.error, null);
});

test("history parser fails closed for malformed JSON and non-array data", () => {
  assert.ok(parseWebsiteHistory("{broken").error);
  assert.ok(parseWebsiteHistory(JSON.stringify({ version: 1 })).error);
  assert.deepEqual(parseWebsiteHistory(null), { entries: [], invalidCount: 0, error: null });
});

test("history parser retains only the newest five valid restore points", () => {
  const history = Array.from({ length: 7 }, (_, index) => ({
    version: index + 1,
    savedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
    project: { pages: [{ title: `Page ${index + 1}` }] }
  }));
  const result = parseWebsiteHistory(JSON.stringify(history));
  assert.deepEqual(result.entries.map(entry => entry.version), [3, 4, 5, 6, 7]);
  assert.equal(result.invalidCount, 0);
});
