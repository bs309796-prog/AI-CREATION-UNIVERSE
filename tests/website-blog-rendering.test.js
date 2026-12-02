import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("published Blog Markdown renderer keeps template regex escapes and uses safe DOM text", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf(" function appendInline(parent,source){");
  const end = source.indexOf(" function setArticleMeta(post){", start);
  assert.ok(start >= 0 && end > start, "public Blog Markdown renderer should exist");
  const renderer = source.slice(start, end);
  assert.ok(renderer.includes(String.raw`pattern=/(\\*\\*.+?\\*\\*|\\*[^*]+?\\*|\\[[^\\]]+\\]\\([^)]+\\))/g;`), "regex escapes must survive the outer export template");
  assert.ok(renderer.includes(String.raw`ordered=/^\\d+\\. /.test(line)`), "ordered list detection must retain its digit escape");
  assert.match(renderer, /textContent\s*=/, "user-authored Markdown must be rendered as text nodes");
  assert.doesNotMatch(renderer, /\.innerHTML\s*=/, "Markdown must never be inserted as raw HTML");
  assert.match(renderer, /noopener noreferrer/, "external Markdown links must use safe new-tab rel values");
  assert.match(renderer, /url\.protocol==="https:"&&url\.hostname&&!url\.username&&!url\.password/, "inline images must reject unsafe or credential-bearing URLs");
  assert.match(renderer, /img\.loading="lazy"/, "inline images should load lazily");
  assert.match(renderer, /img\.referrerPolicy="no-referrer"/, "inline images must not leak referrer URLs");
});
