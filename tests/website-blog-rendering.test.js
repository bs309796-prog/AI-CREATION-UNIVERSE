import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("published Blog Markdown renderer keeps template regex escapes and uses safe DOM text", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf(" function appendInline(parent,source){");
  const end = source.indexOf(" function setArticleMeta(post){", start);
  assert.ok(start >= 0 && end > start, "public Blog Markdown renderer should exist");
  const renderer = source.slice(start, end);
  assert.ok(renderer.includes('token.startsWith("![")'), "inline Markdown image syntax must be recognized");
  assert.ok(renderer.includes(String.raw`ordered=/^\\d+\\. /.test(line)`), "ordered list detection must retain its digit escape");
  assert.match(renderer, /textContent\s*=/, "user-authored Markdown must be rendered as text nodes");
  assert.doesNotMatch(renderer, /\.innerHTML\s*=/, "Markdown must never be inserted as raw HTML");
  assert.match(renderer, /noopener noreferrer/, "external Markdown links must use safe new-tab rel values");
  assert.match(renderer, /url\.protocol==="https:"&&url\.hostname&&!url\.username&&!url\.password/, "inline images must reject unsafe or credential-bearing URLs");
  assert.match(renderer, /img\.loading="lazy"/, "inline images should load lazily");
  assert.match(renderer, /img\.referrerPolicy="no-referrer"/, "inline images must not leak referrer URLs");
  assert.match(source, /export function renderBlogMarkdownPreview\\(markdown\\)/, "CMS editor should expose a live Markdown preview renderer");
  assert.match(source, /aria-label="Live article preview"/, "Blog editor should include an accessible live preview region");
  assert.match(source, /url\\.protocol === "https:" && url\\.hostname && !url\\.username && !url\\.password/, "CMS preview images must reject unsafe and credential-bearing URLs");
  assert.match(source, /referrerPolicy: "no-referrer"/, "CMS preview images must suppress referrer headers");
  assert.match(source, /loading: "lazy"/, "CMS preview images should load lazily");
});
