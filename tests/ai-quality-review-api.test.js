import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/generate.js";

function makeQuotaDb() {
  return { prepare() { return { bind() { return { first: async () => ({ request_count: 1 }) }; } }; } };
}
function makeRequest(body) {
  return new Request("https://example.test/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.20" },
    body: JSON.stringify(body)
  });
}
const website = {
  name: "Demo",
  seo: { title: "Demo website", description: "A useful demonstration website for testing." },
  theme: { background: "#ffffff", text: "#111111", accent: "#222222" },
  pages: [{ id: "home", title: "Home", slug: "index", sections: [
    { id: "hero", type: "hero", title: "Welcome", content: "A clear introduction", image: "https://example.com/hero.jpg", imageAlt: "" }
  ] }]
};

test("AI quality review returns bounded, allowlisted findings tied only to real page and section IDs", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const prompt = JSON.parse(options.body).contents[0].parts[0].text;
    assert.match(prompt, /accessibility/);
    assert.match(prompt, /hero/);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ findings: [
        { severity: "high", category: "accessibility", pageId: "home", sectionId: "hero", title: "Missing image alt", problem: "The hero image has no alternative text.", recommendation: "Add accurate alternative text describing the image." },
        { severity: "critical", category: "security", pageId: "not-a-page", sectionId: "fake", title: "Invented location", problem: "Unsupported finding.", recommendation: "Ignore this." },
        { severity: "danger", category: "made-up", pageId: "home", sectionId: "hero", title: "Invalid labels", problem: "Test invalid enum handling.", recommendation: "Review the values." }
      ] }) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Review website quality", mode: "qualityReview", website }),
      env: { GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mode, "qualityReview");
    assert.equal(data.findings.length, 3);
    assert.equal(data.findings[0].pageId, "home");
    assert.equal(data.findings[0].sectionId, "hero");
    assert.equal(data.findings[1].pageId, "");
    assert.equal(data.findings[1].sectionId, "");
    assert.equal(data.findings[2].severity, "info");
    assert.equal(data.findings[2].category, "content");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("AI quality review rejects missing or excessive page collections", async () => {
  const response = await onRequestPost({
    request: makeRequest({ prompt: "Review website quality", mode: "qualityReview", website: { pages: [] } }),
    env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
  });
  const data = await response.json();
  assert.equal(response.status, 400);
  assert.match(data.error, /1–8 pages/);
});
