import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isValidLocalWebsiteProject } from "../src/studio/website-autosave.js";

const validProject = {
  projectId: "valid-local-project",
  pages: [{ id: "home", title: "Home", sections: [{ id: "hero", type: "hero" }] }]
};

function sourceHandler(source, startText, endText) {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start + startText.length);
  assert.ok(start >= 0 && end > start, "handler boundaries exist");
  return source.slice(start, end);
}

test("local project validator accepts a complete non-empty project snapshot", () => {
  assert.equal(isValidLocalWebsiteProject(validProject), true);
  assert.equal(isValidLocalWebsiteProject({
    pages: [{ id: "blank", sections: [] }]
  }), true);
});

test("local project validator rejects missing, primitive, array and empty-page data", () => {
  for (const malformed of [null, undefined, "", 0, [], {}, { pages: [] }, { pages: "not-an-array" }]) {
    assert.equal(isValidLocalWebsiteProject(malformed), false);
  }
});

test("local project validator rejects malformed page and section records", () => {
  const malformed = [
    { pages: [null] },
    { pages: [[]] },
    { pages: [{ sections: "not-an-array" }] },
    { pages: [{ sections: [null] }] },
    { pages: [{ sections: [[]] }] }
  ];
  for (const project of malformed) assert.equal(isValidLocalWebsiteProject(project), false);
});

test("saved-project open validates before flushing or replacing the active editor", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const open = sourceHandler(source, "const openSavedProject =", "const renameSavedProject =");
  const validate = open.indexOf("isValidLocalWebsiteProject(entry.project)");
  const flush = open.indexOf("flushCurrentWebsiteBeforeSwitch(");
  const replace = open.indexOf("replaceWebsiteAndResetHistory(loaded)");
  assert.ok(validate >= 0 && flush > validate && replace > flush);
  assert.match(open, /Its local data is malformed; the current editor content was not replaced\./);
});

test("prompt-based project load validates before flushing or replacing the active editor", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const load = sourceHandler(source, "const loadProject =", "const downloadProjectJSON =");
  const validate = load.indexOf("isValidLocalWebsiteProject(saved[choice])");
  const flush = load.indexOf("flushCurrentWebsiteBeforeSwitch(");
  const replace = load.indexOf("replaceWebsiteAndResetHistory(loaded)");
  assert.ok(validate >= 0 && flush > validate && replace > flush);
  assert.match(load, /Its local data is malformed; the current editor content was not replaced\./);
});
