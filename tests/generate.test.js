import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/generate.js";

function makeQuotaDb() {
  return {
    prepare() {
      return {
        bind() {
          return { first: async () => ({ request_count: 1 }) };
        }
      };
    }
  };
}

function makeRequest(body) {
  return new Request("https://example.test/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("AI generation does not consume Production D1 quota from a Preview hostname", async () => {
  const response = await onRequestPost({
    request: new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Create a portfolio website" })
    }),
    env: {}
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.match(data.error, /isolated Preview D1/);
});

test("fullCode mode returns bounded HTML, CSS, JavaScript and React source", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    html: "<section class='acu-custom-hero'><h1>Welcome</h1></section>",
    css: ".acu-custom-hero { padding: 3rem; }",
    js: "document.addEventListener('DOMContentLoaded', () => {});",
    react: "export default function App() { return <main>Hello</main>; };"
  };

  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.equal(body.generationConfig.maxOutputTokens, 16384);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a portfolio website", mode: "fullCode" }),
      env: { GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.mode, "fullCode");
    assert.deepEqual(data.customCode, generated);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("generation API rejects requests when the Gemini key is missing", async () => {
  const response = await onRequestPost({
    request: makeRequest({ prompt: "Create a portfolio", mode: "fullCode" }),
    env: {}
  });
  assert.equal(response.status, 500);
  const data = await response.json();
  assert.match(data.error, /GEMINI_API_KEY is missing/);
});

test("generation API rejects an empty website prompt", async () => {
  const response = await onRequestPost({
    request: makeRequest({ prompt: "   ", mode: "fullCode" }),
    env: { GEMINI_API_KEY: "test-only-key" }
  });
  assert.equal(response.status, 400);
});

test("fullCode mode rejects incomplete AI source instead of returning an unusable project", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ html: "<main>Only HTML</main>" }) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });

  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a business website", mode: "fullCode" }),
      env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.match(data.error, /incomplete website source code/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fullWebsite mode preserves a generated CTA link", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    name: "Portfolio",
    theme: {},
    seo: { title: "Portfolio", description: "A creative portfolio website." },
    pages: [{
      title: "Home",
      slug: "index",
      sections: [{
        type: "hero",
        title: "Hello",
        buttonText: "View Work",
        buttonUrl: "https://example.com/work"
      }]
    }]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a portfolio website", mode: "fullWebsite" }),
      env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.website.pages[0].sections[0].buttonUrl, "https://example.com/work");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fullWebsite mode ignores malformed nested AI page and section entries", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    name: "Resilient Site",
    theme: null,
    seo: [],
    pages: [
      null,
      {
        title: "Home",
        slug: "index",
        sections: [
          null,
          { type: "hero", title: "Welcome", items: ["One", { unsafe: true }, "Two"] }
        ]
      }
    ]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a resilient website", mode: "fullWebsite" }),
      env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.website.pages.length, 1);
    assert.equal(data.website.pages[0].sections.length, 1);
    assert.deepEqual(data.website.pages[0].sections[0].items, ["One", "Two"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fullWebsite mode rejects a non-object AI website response", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: "null" }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    assert.equal(response.status, 502);
    const data = await response.json();
    assert.match(data.error, /invalid website structure/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("generation API fails closed when the quota database is not configured", async () => {
  const response = await onRequestPost({
    request: makeRequest({ prompt: "Create a portfolio website", mode: "fullWebsite" }),
    env: { GEMINI_API_KEY: "test-only-key" }
  });
  assert.equal(response.status, 503);
  const data = await response.json();
  assert.match(data.error, /usage-limit database is not configured/i);
});


test("fullWebsite mode removes unsafe AI-generated links and non-HTTPS images", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    name: "Safe Portfolio",
    theme: {},
    seo: { title: "Safe Portfolio", description: "A portfolio." },
    pages: [{
      title: "Home",
      slug: "index",
      sections: [
        {
          type: "hero",
          title: "Unsafe CTA",
          buttonText: "Click",
          buttonUrl: "javascript:alert(1)",
          image: "data:image/svg+xml,<svg onload=alert(1)>",
          heroBackgroundImage: "http://insecure.example/image.jpg"
        },
        {
          type: "cta",
          title: "Safe CTA",
          buttonText: "View Work",
          buttonUrl: "./work.html",
          image: "https://cdn.example.test/work.jpg"
        },
        {
          type: "contact",
          title: "Contact",
          buttonText: "Email",
          buttonUrl: "mailto:hello@example.test"
        }
      ]
    }]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a portfolio website", mode: "fullWebsite" }),
      env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    const [unsafe, safe, contact] = data.website.pages[0].sections;
    assert.equal(unsafe.buttonUrl, "");
    assert.equal(unsafe.image, "");
    assert.equal(unsafe.heroBackgroundImage, "");
    assert.equal(safe.buttonUrl, "./work.html");
    assert.equal(safe.image, "https://cdn.example.test/work.jpg");
    assert.equal(contact.buttonUrl, "mailto:hello@example.test");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("generation API rejects oversized streamed requests without Content-Length", async () => {
  const payload = new Uint8Array(64 * 1024 + 1).fill(97);
  const request = new Request("https://example.test/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(payload);
        controller.close();
      }
    }),
    duplex: "half"
  });
  const response = await onRequestPost({
    request,
    env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
  });
  assert.equal(response.status, 413);
  const data = await response.json();
  assert.match(data.error, /request is too large/i);
});
