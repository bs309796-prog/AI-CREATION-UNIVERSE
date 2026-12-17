import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Website Studio exposes page-only and selected-section AI editing actions", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /AI Edit Current Page Only/);
  assert.match(source, /AI Edit Selected Section Only/);
  assert.match(source, /applyScopedWebsiteRevision\(current, data\.website, revisionScope\)/);
  assert.match(source, /lastRevisionScopeRef\.current/);
});

test("AI generation API validates scoped revision targets and instructs strict scope", async () => {
  const source = await readFile(new URL("../functions/api/generate.js", import.meta.url), "utf8");
  assert.match(source, /body\.revisionScope/);
  assert.match(source, /The selected page is not part of this website/);
  assert.match(source, /The selected section is not part of this page/);
  assert.match(source, /STRICT SCOPE: Edit ONLY section ID/);
  assert.match(source, /STRICT SCOPE: Edit ONLY page ID/);
  assert.match(source, /buildWebsiteRevisionPrompt\(userIdea, revisionSource, revisionScope\)/);
});
