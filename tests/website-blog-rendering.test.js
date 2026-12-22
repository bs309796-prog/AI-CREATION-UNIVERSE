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


test("published Blog Markdown renderer creates safe DOM nodes for hostile and valid Markdown", async () => {
  const { runInNewContext } = await import("node:vm");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf(" function appendInline(parent,source){");
  const end = source.indexOf(" function setArticleMeta(post){", start);
  assert.ok(start >= 0 && end > start);
  const elements = [];
  const makeElement = tag => {
    const node = {
      nodeType: 1, tagName: String(tag).toUpperCase(), children: [], style: {},
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = [...items]; }
    };
    Object.defineProperty(node, "textContent", {
      get() { return this.children.map(child => child.textContent || "").join(""); },
      set(value) { this.children = [{ nodeType: 3, textContent: String(value) }]; }
    });
    elements.push(node);
    return node;
  };
  const document = {
    createElement: makeElement,
    createTextNode: value => ({ nodeType: 3, textContent: String(value) })
  };
  const window = { location: { href: "https://site.example/blog", origin: "https://site.example" } };
  const renderer = runInNewContext(source.slice(start, end).replaceAll("\\\\", "\\") + ";({ appendInline, renderMarkdown })", { document, window, URL });
  const root = makeElement("div");
  renderer.renderMarkdown(root, [
    "# Safe heading",
    "<script>globalThis.pwned=true</script>",
    "<img src=x onerror=alert(1)>",
    "[javascript](javascript:alert(1))",
    "[data](data:text/html,evil)",
    "![unsafe](data:image/svg+xml,<svg onload=alert(1)>)",
    "![credentials](https://user:pass@safe.example/image.png)",
    "[external](https://outside.example/article)",
    "![safe image](https://cdn.example/image.webp)",
    "```html",
    "<iframe src=javascript:alert(1)>",
    "```"
  ].join("\n"));
  const visit = node => [node, ...(node.children || []).flatMap(visit)];
  const rendered = visit(root);
  const tags = rendered.filter(node => node.nodeType === 1).map(node => node.tagName);
  assert.equal(tags.includes("SCRIPT"), false);
  assert.equal(tags.includes("IFRAME"), false);
  assert.equal(tags.includes("IMG"), true);
  const images = rendered.filter(node => node.tagName === "IMG");
  assert.equal(images.length, 1);
  assert.equal(images[0].src, "https://cdn.example/image.webp");
  assert.equal(images[0].referrerPolicy, "no-referrer");
  const links = rendered.filter(node => node.tagName === "A");
  assert.equal(links.length, 1);
  assert.equal(links[0].href, "https://outside.example/article");
  assert.equal(links[0].rel, "noopener noreferrer");
  const textContent = rendered.filter(node => node.nodeType === 3).map(node => node.textContent).join("\n");
  assert.match(textContent, /<script>/);
  assert.match(textContent, /onerror=alert/);
  assert.match(textContent, /javascript:alert/);
  assert.match(textContent, /data:text\/html/);
  assert.match(textContent, /unsafe/);
  assert.match(textContent, /credentials/);
  assert.match(textContent, /<iframe/);
});


test("public Blog detail, category archive, cover images and SEO metadata stay connected safely", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.ok(source.includes('params.get("article")'), "article query parameter should load a detail page");
  assert.ok(source.includes('apiURL("/api/website-blog?projectId="+encodeURIComponent(projectId)+"&slug="+encodeURIComponent(articleSlug))'), "detail pages should resolve the published article by slug");
  assert.ok(source.includes('backUrl.searchParams.delete("article")'), "detail back navigation should return to the listing");
  assert.ok(source.includes('categoryUrl.searchParams.set("categoryId",post.categoryId)'), "detail and listing category links should open the matching archive");
  assert.ok(source.includes('query.set("categoryId",categoryId)'), "category archive selection should filter the API request");
  assert.ok(source.includes('document.title=(post.seoTitle||post.title)'), "article SEO title should update the document title");
  assert.ok(source.includes('setMeta("name","description",post.seoDescription||post.excerpt||"")'), "SEO description should update the document description");
  assert.ok(source.includes('setMeta("property","og:title",post.seoTitle||post.title)'), "Open Graph title should be populated");
  assert.ok(source.includes('setMeta("property","og:description",post.seoDescription||post.excerpt||"")'), "Open Graph description should be populated");
  assert.ok(source.includes("canonical.href=window.location.href"), "article canonical URL should match the current detail URL");
  assert.ok(source.split('img.referrerPolicy="no-referrer"').length - 1 >= 2, "detail and listing cover images should suppress referrers");
  assert.ok(source.includes('img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer"'), "listing cover images should load lazily and asynchronously");
  assert.ok(source.includes('url.protocol==="https:"&&url.hostname&&!url.username&&!url.password'), "cover images should be restricted to credential-free HTTPS URLs");
});
