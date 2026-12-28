import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptyPromptLibrary,
  normalizePromptLibrary,
  recordPromptHistoryEntry,
  setPromptHistoryEnabled,
  setPromptHistoryRetention,
  clearPromptHistory,
  saveReusablePrompt,
  removeReusablePrompt,
  MAX_PROMPT_HISTORY_ENTRIES,
  MAX_REUSABLE_PROMPTS
} from "../src/studio/prompt-library.js";

const DAY = 24 * 60 * 60 * 1000;

test("prompt history is off by default and never records prompts without opt-in", () => {
  const empty = createEmptyPromptLibrary();
  assert.equal(empty.historyEnabled, false);
  const unchanged = recordPromptHistoryEntry(empty, { id: "one", text: "private prompt", now: 1000 });
  assert.deepEqual(unchanged.history, []);
});

test("opt-in history records prompt text locally and deduplicates the same mode/text", () => {
  const enabled = setPromptHistoryEnabled(createEmptyPromptLibrary(), true, 1000);
  const first = recordPromptHistoryEntry(enabled, { id: "one", text: "  Build a portfolio  ", mode: "website", now: 2000 });
  const second = recordPromptHistoryEntry(first, { id: "two", text: "Build a portfolio", mode: "website", now: 3000 });
  assert.equal(second.history.length, 1);
  assert.equal(second.history[0].id, "two");
  assert.equal(second.history[0].text, "Build a portfolio");
  assert.equal(second.history[0].createdAt, 3000);
});

test("history retention prunes expired entries and supports 7, 30 and 90 day limits", () => {
  const now = 100 * DAY;
  const enabled = setPromptHistoryEnabled(createEmptyPromptLibrary(), true, now);
  const input = {
    ...enabled,
    history: [
      { id: "fresh", text: "Fresh", mode: "website", createdAt: now - 6 * DAY },
      { id: "old", text: "Old", mode: "website", createdAt: now - 8 * DAY }
    ]
  };
  const seven = setPromptHistoryRetention(input, 7, now);
  assert.deepEqual(seven.history.map(item => item.id), ["fresh"]);
  const thirty = setPromptHistoryRetention(input, 30, now);
  assert.equal(thirty.history.length, 2);
  const invalid = setPromptHistoryRetention(input, 365, now);
  assert.equal(invalid.retentionDays, 30);
});

test("history is capped at 20 entries and disabling history clears stored history", () => {
  const now = 1000;
  let library = setPromptHistoryEnabled(createEmptyPromptLibrary(), true, now);
  for (let i = 0; i < 25; i++) {
    library = recordPromptHistoryEntry(library, { id: String(i), text: "Prompt " + i, now: now + i });
  }
  assert.equal(library.history.length, MAX_PROMPT_HISTORY_ENTRIES);
  assert.equal(library.history[0].text, "Prompt 24");
  const disabled = setPromptHistoryEnabled(library, false, now + 30);
  assert.equal(disabled.historyEnabled, false);
  assert.deepEqual(disabled.history, []);
  assert.deepEqual(clearPromptHistory(library, now + 30).history, []);
});

test("reusable prompts are saved explicitly, independent of history opt-in, and removable", () => {
  let library = createEmptyPromptLibrary();
  library = saveReusablePrompt(library, { id: "reusable-1", name: "Portfolio starter", text: "Build a simple portfolio", now: 2000 });
  assert.equal(library.historyEnabled, false);
  assert.equal(library.history.length, 0);
  assert.equal(library.reusablePrompts.length, 1);
  assert.equal(library.reusablePrompts[0].text, "Build a simple portfolio");
  library = removeReusablePrompt(library, "reusable-1", 3000);
  assert.equal(library.reusablePrompts.length, 0);
});

test("reusable prompts are capped and malformed stored records are ignored", () => {
  let library = createEmptyPromptLibrary();
  for (let i = 0; i < MAX_REUSABLE_PROMPTS + 2; i++) {
    library = saveReusablePrompt(library, { id: "r" + i, name: "Prompt " + i, text: "Reusable " + i, now: 1000 + i });
  }
  assert.equal(library.reusablePrompts.length, MAX_REUSABLE_PROMPTS);
  const normalized = normalizePromptLibrary({
    version: 1, historyEnabled: true, retentionDays: 30,
    history: [{ id: "bad", text: "", createdAt: 1000 }, null],
    reusablePrompts: [{ id: "bad", name: "", text: "x" }, null]
  }, 2000);
  assert.deepEqual(normalized.history, []);
  assert.deepEqual(normalized.reusablePrompts, []);
});
