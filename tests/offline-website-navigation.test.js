import test from "node:test";
import assert from "node:assert/strict";
import { buildOfflineWebsitePageHTML } from "../src/studio/offline-website-navigation.js";

const page = (title, slug, content) => ({
  slug,
  title,
  html: `<!doctype html><html><head><title>${title}</title></head><body><nav><a href="#acu-page-home" data-acu-offline-page="home">Home</a><a href="#acu-page-about" data-acu-offline-page="about">About</a></nav><main id="main-content">${content}</main></body></html>`
});

test("offline export embeds every page and uses same-document navigation", () => {
  const pages = [
    page("Home | Example", "index", "<h1>Home content</h1>"),
    page("About | Example", "about", "<h1>About content</h1>")
  ];
  const output = buildOfflineWebsitePageHTML(pages[0].html, pages, "index");
  assert.match(output, /id="acu-offline-pages"/);
  assert.match(output, /"slug":"about"/);
  assert.ok(output.includes(String.raw`"content":"\u003ch1>About content\u003c/h1>"`));
  assert.match(output, /location\.hash="acu-page-"/);
  assert.match(output, /data-acu-offline-page/);
  assert.match(output, /<main id="main-content"><h1>Home content<\/h1><\/main>/);
});

test("offline export escapes script-closing markup inside embedded page content", () => {
  const pages = [
    page("Home", "index", '<div>safe</div><script>window.example="</script>";</script>'),
    page("About", "about", "<p>About</p>")
  ];
  const output = buildOfflineWebsitePageHTML(pages[0].html, pages, "index");
  assert.ok(output.includes("\\u003c/script>"));
  assert.ok(output.indexOf('id="acu-offline-pages"') < output.indexOf("<script>\n(function"));
});

test("offline export rejects missing pages, unsafe slugs and malformed HTML", () => {
  assert.throws(() => buildOfflineWebsitePageHTML(page("Home", "index", "<p>Home</p>").html, [], "index"));
  assert.throws(() => buildOfflineWebsitePageHTML(page("Home", "index", "<p>Home</p>").html, [
    page("Bad", "../bad", "<p>Bad</p>")
  ], "index"));
  assert.throws(() => buildOfflineWebsitePageHTML("<html><body></body></html>", [
    page("Home", "index", "<p>Home</p>")
  ], "index"));
});
