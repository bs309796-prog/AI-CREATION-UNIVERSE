import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Website Studio integrates prompt history, reusable prompts and local generation restore", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /Recent prompts/);
  assert.match(source, /Reusable prompts/);
  assert.match(source, /Save Prompt/);
  assert.match(source, /AI Generation Versions/);
  assert.match(source, /Restore Selected AI Version/);
  assert.match(source, /rememberAiPromptAndVersion\(generated, prompt, "website"\)/);
  assert.match(source, /rememberAiPromptAndVersion\(revised, prompt/);
});

test("AI version restore preserves the active cloud identity and hosting configuration", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const restoreAiGenerationVersion =");
  const end = source.indexOf("const saveCurrentReusablePrompt", start);
  const handler = source.slice(start, end);
  assert.match(handler, /projectId: current\.projectId/);
  assert.match(handler, /ownerKey: current\.ownerKey/);
  assert.match(handler, /publishedUrl: current\.publishedUrl/);
  assert.match(handler, /customDomain: current\.customDomain/);
  assert.match(handler, /replaceWebsiteAndResetHistory\(restored\)/);
});
