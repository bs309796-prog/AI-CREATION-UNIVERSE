import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("prompt library is loaded and stored only in browser localStorage", () => {
  assert.match(source, /window\.localStorage\.getItem\(PROMPT_LIBRARY_STORAGE_KEY\)/);
  assert.match(source, /window\.localStorage\.setItem\(PROMPT_LIBRARY_STORAGE_KEY/);
  assert.match(source, /createEmptyPromptLibrary/);
  assert.match(source, /normalizePromptLibrary/);
});

test("prompt history is opt-in, retained for a user-selected period and clearable", () => {
  assert.match(source, /checked=\{promptLibrary\.historyEnabled\}/);
  assert.match(source, /setPromptHistoryEnabled\(current, event\.target\.checked\)/);
  assert.match(source, /PROMPT_HISTORY_RETENTION_OPTIONS\.map/);
  assert.match(source, /setPromptHistoryRetention\(current, event\.target\.value\)/);
  assert.match(source, /clearPromptHistory\(current\)/);
  assert.match(source, /Turning it off clears saved history/);
});

test("all AI prompt workflows record history only through the opt-in helper", () => {
  assert.match(source, /const trackPromptHistory = \(mode, value = prompt\) =>/);
  assert.match(source, /current\.historyEnabled[\s\S]*?recordPromptHistoryEntry/);
  for (const [handler, mode] of [
    ["generateWebsite", "website"],
    ["reviseWebsiteWithAI", "revision"],
    ["reviseSelectedWithAI", "selection"],
    ["generateCodeWebsite", "code"],
    ["requestAIQualityReview", "quality"]
  ]) {
    const start = source.indexOf("const " + handler + " = async");
    assert.ok(start >= 0, handler + " handler must exist");
    const expectedCall = mode === "quality" ? 'trackPromptHistory("quality",' : `trackPromptHistory("${mode}")`;
    assert.ok(source.slice(start, start + 240).includes(expectedCall), handler + " must record its prompt mode");
  }
});

test("reusable prompts require explicit save and can be used or deleted", () => {
  assert.match(source, /saveReusablePrompt\(promptLibrary/);
  assert.match(source, /Save Current Prompt/);
  assert.match(source, /onClick=\{\(\) => setPrompt\(item\.text\)\}/);
  assert.match(source, /removeReusablePrompt\(current, item\.id\)/);
  assert.match(source, /remain until you delete them/);
  assert.match(source, /Reusable Prompts \(/);
});

test("prompt library warns users not to store passwords, API keys or customer secrets", () => {
  assert.match(source, /Do not put passwords, API keys or customer secrets in prompts/);
  assert.match(source, /they are not uploaded to ACU servers/);
});
