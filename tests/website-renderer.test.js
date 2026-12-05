import test from "node:test";
import assert from "node:assert/strict";
import { createWebsiteSchema } from "../src/studio/websiteSchema.js";
import { renderWebsiteHTML } from "../src/studio/websiteRenderer.js";

function renderWithImage(image) {
  const website = createWebsiteSchema("Safe Site");
  website.pages[0].sections = [{
    id: "hero",
    type: "hero",
    title: "Welcome",
    subtitle: "A safe website",
    image
  }];
  return renderWebsiteHTML(website, website.pages[0].id);
}

test("website renderer escapes user-controlled text and blocks script links", () => {
  const website = createWebsiteSchema("Safe <script>alert(1)</script>");
  website.pages[0].sections = [{
    id: "hero",
    type: "hero",
    title: "<img src=x onerror=alert(1)>",
    subtitle: "Hello <svg onload=alert(1)>",
    buttonText: "Open",
    buttonLink: "javascript:alert(1)"
  }];
  const html = renderWebsiteHTML(website, website.pages[0].id);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(html, /<img src=x onerror=/);
  assert.doesNotMatch(html, /<svg onload=/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("website renderer rejects traversal in generated page navigation", () => {
  const website = createWebsiteSchema("Safe Navigation");
  website.pages.push({
    id: "unsafe",
    title: "Unsafe",
    slug: "/%2e%2e/api",
    sections: []
  });
  const html = renderWebsiteHTML(website, website.pages[0].id);
  assert.equal(html.includes('href="/%2e%2e/api"'), false);
  assert.match(html, /href="#"/);
});

test("website renderer permits HTTPS and safe local image paths", () => {
  assert.match(renderWithImage("https://cdn.example.com/hero.webp"), /src="https:\/\/cdn\.example\.com\/hero\.webp"/);
  assert.match(renderWithImage("/assets/hero.webp"), /src="\/assets\/hero\.webp"/);
  assert.ok(renderWithImage("data:image/png;base64,aGVsbG8=").includes('src="data:image/png;base64,aGVsbG8="'));
});

test("website renderer suppresses referrer leakage for external hero images", () => {
  const html = renderWithImage("https://cdn.example.com/hero.webp");
  assert.match(html, /<img class="hero-image"[^>]*referrerpolicy="no-referrer"/);
  assert.match(html, /<img class="hero-image"[^>]*decoding="async"/);
});

test("website renderer rejects malformed raster data URL base64 padding", () => {
  for (const payload of ["A===", "AA=A", "AAAA====", "abcde", "AA==AAAA", "AB==", "AAB="]) {
    const html = renderWithImage(`data:image/png;base64,${payload}`);
    assert.doesNotMatch(html, /class="hero-image"/, payload);
  }
  assert.match(renderWithImage("data:image/png;base64,aGVsbG8="), /class="hero-image"/);
});

test("website renderer rejects insecure and unsafe image URLs", () => {
  for (const image of [
    "http://cdn.example.com/hero.webp",
    "https://user:pass@cdn.example.com/hero.webp",
    "https://",
    "//evil.example/hero.webp",
    "javascript:alert(1)",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "/assets/../secret.svg",
    "/assets/%2e%2e/secret.svg",
    "/assets/%2Fsecret.svg",
    "/assets/%5c..%5csecret.svg",
    "https://user:pass@cdn.example.com/hero.webp",
    "/assets\\\\..\\\\secret.svg"
  ]) {
    const html = renderWithImage(image);
    assert.doesNotMatch(html, /class="hero-image"/, image);
    assert.doesNotMatch(html, /onload=alert/);
  }
});
