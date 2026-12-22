import test from "node:test";
import assert from "node:assert/strict";
import { createBlogSlug, prepareBlogPostPayload } from "../src/studio/blog-post-validation.js";

test("slug generation normalizes Unicode, punctuation and repeated separators", () => {
  assert.equal(createBlogSlug("  Café & AI: 2026! "), "cafe-ai-2026");
  assert.equal(createBlogSlug("नमस्ते"), "");
  assert.equal(createBlogSlug("A---B___C"), "a-b-c");
  assert.equal(createBlogSlug("x".repeat(220)).length, 100);
});

test("post payload requires a title and creates a slug when omitted", () => {
  const valid = prepareBlogPostPayload({ title: "My First Article", status: "draft" });
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.payload.slug, "my-first-article");
  assert.deepEqual(prepareBlogPostPayload({ title: "  " }).errors, ["Article title is required.", "Add a title or a valid URL slug using letters and numbers."]);
});

test("post payload validates status and HTTPS cover image URLs", () => {
  assert.ok(prepareBlogPostPayload({ title: "Hello", status: "live" }).errors.some(error => error.includes("status")));
  assert.ok(prepareBlogPostPayload({ title: "Hello", coverImageUrl: "http://example.com/a.jpg" }).errors.some(error => error.includes("HTTPS")));
  assert.ok(prepareBlogPostPayload({ title: "Hello", coverImageUrl: "https://user:pass@example.com/a.jpg" }).errors.some(error => error.includes("credentials")));
  const safe = prepareBlogPostPayload({ title: "Hello", coverImageUrl: "https://example.com/a.jpg", tags: "one, two" });
  assert.deepEqual(safe.errors, []);
  assert.deepEqual(safe.payload.tags, ["one", "two"]);
});

test("post payload trims metadata and caps tag count", () => {
  const result = prepareBlogPostPayload({ title: " Hello ", authorName: " Author ", excerpt: " Summary ", tags: Array.from({ length: 25 }, (_, i) => "tag" + i) });
  assert.equal(result.payload.title, "Hello");
  assert.equal(result.payload.authorName, "Author");
  assert.equal(result.payload.excerpt, "Summary");
  assert.equal(result.payload.tags.length, 12);
});


test("post payload deduplicates tags case-insensitively and matches the API tag limit", () => {
  const result = prepareBlogPostPayload({
    title: "Tag Test",
    tags: [" News ", "news", "Guides", "NEWS", "Updates", "Web", "Design", "AI", "Tips", "Jobs", "Career", "Studio", "Extra"]
  });
  assert.deepEqual(result.payload.tags, [
    "News", "Guides", "Updates", "Web", "Design", "AI", "Tips", "Jobs", "Career", "Studio", "Extra"
  ]);
});

test("post slug normalization matches the API 100-character boundary", () => {
  const result = prepareBlogPostPayload({ title: "Valid title", slug: "x".repeat(140) });
  assert.equal(result.payload.slug.length, 100);
});
