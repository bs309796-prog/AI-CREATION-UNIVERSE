import test from "node:test";
import assert from "node:assert/strict";
import {
  readPromptHistory, recordPromptHistory, readReusablePrompts,
  saveReusablePrompt, deleteReusablePrompt, readGenerationVersions,
  saveGenerationVersion
} from "../src/studio/ai-generation-library.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values
  };
}

test("prompt history is local, bounded, deduplicated and validates malformed storage", () => {
  const storage = memoryStorage();
  recordPromptHistory(storage, "Build a portfolio", "website", "2026-12-17T10:00:00.000Z");
  recordPromptHistory(storage, "Build a portfolio", "website", "2026-12-17T10:01:00.000Z");
  for (let i = 0; i < 24; i++) recordPromptHistory(storage, "Prompt " + i, "website", "2026-12-17T11:" + String(i).padStart(2, "0") + ":00.000Z");
  const history = readPromptHistory(storage);
  assert.equal(history.length, 20);
  assert.equal(history[0].prompt, "Prompt 23");
  assert.equal(history.filter(item => item.prompt === "Build a portfolio").length, 0);
  storage.setItem("acu-ws-ai-prompt-history-v1", "{bad json");
  assert.deepEqual(readPromptHistory(storage), []);
});

test("reusable prompts can be saved, updated and deleted", () => {
  const storage = memoryStorage();
  const first = saveReusablePrompt(storage, "Landing Page", "Create a clean landing page", "2026-12-17T10:00:00.000Z");
  assert.equal(first.ok, true);
  const updated = saveReusablePrompt(storage, "landing page", "Create an accessible landing page", "2026-12-17T10:01:00.000Z");
  assert.equal(updated.entries.length, 1);
  assert.equal(readReusablePrompts(storage)[0].prompt, "Create an accessible landing page");
  const deleted = deleteReusablePrompt(storage, updated.entries[0].id);
  assert.equal(deleted.ok, true);
  assert.deepEqual(readReusablePrompts(storage), []);
});

test("generation versions are project-scoped, bounded and never persist Owner Keys", () => {
  const storage = memoryStorage();
  const website = { projectId: "project-123", ownerKey: "DO-NOT-PERSIST", pages: [{ id: "home", sections: [{ id: "hero", content: "v1" }] }] };
  const saved = saveGenerationVersion(storage, website, "Build home", "website", "2026-12-17T10:00:00.000Z");
  assert.equal(saved.ok, true);
  assert.equal(saved.entries.length, 1);
  assert.equal("ownerKey" in saved.entries[0].website, false);
  assert.equal([...storage.values.values()].some(value => value.includes("DO-NOT-PERSIST")), false);
  assert.equal(readGenerationVersions(storage, "project-123").length, 1);
  assert.equal(readGenerationVersions(storage, "another-project").length, 0);
  for (let i = 0; i < 10; i++) saveGenerationVersion(storage, { ...website, pages: [{ id: "home", sections: [{ id: "hero", content: "v" + i }] }] }, "Prompt " + i, "revision", "2026-12-17T11:" + String(i).padStart(2, "0") + ":00.000Z");
  assert.equal(readGenerationVersions(storage, "project-123").length, 8);
  assert.equal(readGenerationVersions(storage, "project-123")[0].website.pages[0].sections[0].content, "v9");
});

test("oversized or invalid generation versions fail safely without replacing saved history", () => {
  const storage = memoryStorage();
  const good = saveGenerationVersion(storage, { projectId: "p", pages: [{ id: "home" }] }, "safe", "website", "2026-12-17T10:00:00.000Z");
  assert.equal(good.ok, true);
  const oversized = saveGenerationVersion(storage, { projectId: "p", pages: [{ content: "x".repeat(360000) }] }, "large", "website", "2026-12-17T10:01:00.000Z");
  assert.equal(oversized.ok, false);
  assert.equal(readGenerationVersions(storage, "p").length, 1);
  assert.equal(saveGenerationVersion(storage, null, "", "website").ok, false);
});
