import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Advanced Code Editor labels are programmatically associated with all code fields", () => {
  for (const [id, label] of [
    ["ws-custom-html", "Custom HTML"],
    ["ws-custom-css", "Custom CSS"],
    ["ws-custom-js", "Custom JavaScript"],
    ["ws-custom-react", "React Component (JSX)"]
  ]) {
    assert.ok(source.includes('<label htmlFor="' + id + '">' + label + '</label>'));
    assert.ok(source.includes('<textarea id="' + id + '" aria-describedby="ws-code-editor-help"'));
  }
});

test("Advanced Code Editor prevents mobile text assistance from mutating code", () => {
  const start = source.indexOf('id="ws-code-editor-help"');
  const end = source.indexOf("</div>}", start);
  const editor = source.slice(start, end);
  assert.equal((editor.match(/spellCheck={false}/g) || []).length, 4);
  assert.equal((editor.match(/autoCapitalize="off"/g) || []).length, 4);
  assert.equal((editor.match(/autoCorrect="off"/g) || []).length, 4);
});
