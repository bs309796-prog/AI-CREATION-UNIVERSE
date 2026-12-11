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
  assert.ok(source.includes("export function renderBlogMarkdownPreview(markdown)"), "CMS editor should expose a live Markdown preview renderer");
  assert.match(source, /aria-label="Live article preview"/, "Blog editor should include an accessible live preview region");
  assert.ok(source.includes('url.protocol === "https:" && url.hostname && !url.username && !url.password'), "CMS preview images must reject unsafe and credential-bearing URLs");
  assert.match(source, /referrerPolicy: "no-referrer"/, "CMS preview images must suppress referrer headers");
  assert.match(source, /loading: "lazy"/, "CMS preview images should load lazily");
  assert.ok(source.includes("const insertBlogImage = (asCover = false) =>"), "Blog CMS should provide an image insertion workflow");
  assert.ok(source.includes("const blogContentRef = useRef(null);"), "Blog editor should retain its Markdown textarea reference");
  assert.ok(source.includes("textarea.selectionStart"), "image insertion should respect the current text cursor");
  assert.ok(source.includes("textarea.selectionEnd"), "image insertion should replace a selected Markdown range");
  assert.ok(source.includes("Image Markdown inserted at the cursor position."), "image insertion should confirm cursor-aware placement");
  assert.ok(source.includes('ref={blogContentRef} aria-label="Article Markdown content"'), "Markdown editor should expose an accessible label and cursor reference");
  assert.ok(source.includes("Image URL must be a valid HTTPS address without embedded credentials."), "image insertion must reject unsafe URLs");
  assert.ok(source.includes("Image Markdown inserted at the cursor position."), "image insertion should provide clear editor feedback");
  assert.ok(source.includes("Article cover preview"), "Blog CMS should preview a selected cover image");
  assert.ok(source.includes("Use as Cover"), "Blog CMS should allow setting the supplied image as the article cover");
  assert.ok(source.includes("Insert into Article"), "Blog CMS should allow inserting image Markdown into article content");
  assert.match(source, /Article tags preview/, "live article preview should display parsed tag chips");
  assert.match(source, /blogCategories\.find\(category => category\.id === blogDraft\.categoryId\)/, "live article preview should resolve the selected category name");
  assert.match(source, /blogDraft\.status === "published"/, "live article preview should clearly distinguish published and draft states");
  assert.match(source, /Search preview/, "live article preview should expose SEO title and description");
  assert.match(source, /Article cover\"/, "live article preview should include the selected cover image");
  assert.match(source, /By \{blogDraft\.authorName\.trim\(\)\}/, "live article preview should show the author byline");
});


test("public Blog category archives expose filtering and preserve article navigation", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /Filter articles by category/);
  assert.match(source, /query\.set\("categoryId",categoryId\)/);
  assert.match(source, /categorySelect\.addEventListener\("change",\(\)=>fetchPage\(true\)\)/);
  assert.match(source, /categoryUrl\.searchParams\.set\("categoryId",post\.categoryId\)/);
  assert.match(source, /initialCategoryId/);
});
