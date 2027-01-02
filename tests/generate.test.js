import test from "node:test";
import assert from "node:assert/strict";
import { build as esbuild } from "esbuild";
import { onRequestGet, onRequestPost } from "../functions/api/generate.js";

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
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",}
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
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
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
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",}
  });
  assert.equal(response.status, 503);
  const data = await response.json();
  assert.match(data.error, /GEMINI_API_KEY is missing/);
});

test("public AI generation rejects unauthenticated requests before quota or provider use", async () => {
  let providerCalled = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    providerCalled = true;
    throw new Error("Provider must not be called for anonymous requests.");
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a portfolio", mode: "fullCode" }),
      env: { GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 401);
    assert.equal(data.success, false);
    assert.match(data.error, /sign in/i);
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("public AI generation rejects malformed bearer tokens even in anonymous test mode", async () => {
  const request = new Request("https://example.test/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer not-a-valid-token" },
    body: JSON.stringify({ prompt: "Create a portfolio", mode: "fullCode" })
  });
  const response = await onRequestPost({
    request,
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
  });
  assert.equal(response.status, 401);
  const data = await response.json();
  assert.match(data.error, /invalid platform session token/i);
});

test("generation API rejects an empty website prompt", async () => {
  const response = await onRequestPost({
    request: makeRequest({ prompt: "   ", mode: "fullCode" }),
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key" }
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
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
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
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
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
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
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
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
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
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key" }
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
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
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
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
  });
  assert.equal(response.status, 413);
  const data = await response.json();
  assert.match(data.error, /request is too large/i);
});

test("AI website revisions preserve favicon, page share image and hero design controls", async () => {
  const originalFetch = globalThis.fetch;
  const currentWebsite = {
    name: "Existing Site",
    theme: { background: "#ffffff", surface: "#f3f4f6", text: "#172033", accent: "#6c5ce7", font: "Arial, sans-serif" },
    seo: { title: "Existing Site", description: "An existing website description.", faviconUrl: "https://cdn.example.test/favicon.png", language: "ja" },
    pages: [{
      id: "page-home",
      title: "Home",
      slug: "index",
      seoTitle: "Home",
      seoDescription: "Home page description for search engines.",
      socialImageUrl: "https://cdn.example.test/social.png",
      noIndex: true,
      sections: [{
        id: "hero-main",
        type: "hero",
        title: "Existing hero",
        subtitle: "Existing subtitle",
        buttonText: "Explore",
        buttonUrl: "https://example.test/explore",
        image: "https://cdn.example.test/hero.png",
        heroBackgroundImage: "https://cdn.example.test/hero-bg.png",
        imageAlt: "A landscape",
        backgroundColor: "#123456",
        textColor: "#ffffff",
        textAlign: "left",
        paddingY: 92,
        cornerRadius: 24,
        shadow: "lifted",
        heroOverlayOpacity: 78,
        heroBackgroundPosition: "right top",
        items: []
      }]
    }]
  };
  const generated = {
    ...currentWebsite,
    pages: [{
      ...currentWebsite.pages[0],
      sections: [{
        ...currentWebsite.pages[0].sections[0],
        title: "Updated hero"
      }]
    }]
  };
  globalThis.fetch = async (_url, options) => {
    const prompt = JSON.parse(options.body).contents[0].parts[0].text;
    assert.match(prompt, /faviconUrl/);
    assert.match(prompt, /socialImageUrl/);
    assert.match(prompt, /heroOverlayOpacity/);
    assert.match(prompt, /"language":"ja"/);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Only improve the hero title", mode: "reviseWebsite", website: currentWebsite }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.website.seo.faviconUrl, currentWebsite.seo.faviconUrl);
    assert.equal(data.website.seo.language, "ja");
    assert.equal(data.website.pages[0].socialImageUrl, currentWebsite.pages[0].socialImageUrl);
    assert.equal(data.website.pages[0].noIndex, true);
    const section = data.website.pages[0].sections[0];
    assert.equal(section.id, "hero-main");
    assert.equal(section.cornerRadius, 24);
    assert.equal(section.shadow, "lifted");
    assert.equal(section.heroOverlayOpacity, 78);
    assert.equal(section.heroBackgroundPosition, "right top");
    assert.equal(section.title, "Updated hero");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("fullWebsite mode generates and normalizes a multi-page website response", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    name: "Three Page Studio",
    theme: { background: "#ffffff", surface: "#f3f4f6", text: "#172033", accent: "#123456" },
    seo: { title: "Three Page Studio", description: "A complete multi-page website." },
    pages: [
      {
        title: "Home",
        slug: "index",
        sections: [
          { type: "hero", title: "Welcome", buttonText: "Explore services", buttonUrl: "#services" },
          { type: "about", title: "About the studio", content: "A short introduction." }
        ]
      },
      {
        title: "Services",
        slug: "services",
        sections: [
          { type: "services", title: "What we do", items: ["Design", "Development"] },
          { type: "cta", title: "Start a project", buttonText: "Contact us", buttonUrl: "./contact.html" }
        ]
      },
      {
        title: "Contact",
        slug: "contact",
        sections: [
          { type: "contact", title: "Get in touch", content: "Send us a message." }
        ]
      }
    ]
  };
  globalThis.fetch = async (_url, options) => {
    const requestBody = JSON.parse(options.body);
    assert.equal(requestBody.generationConfig.responseMimeType, "application/json");
    assert.equal(requestBody.generationConfig.maxOutputTokens, 16384);
    assert.match(requestBody.contents[0].parts[0].text, /Create between 1 and 5 useful pages/);
    assert.match(requestBody.contents[0].parts[0].text, /First page must be Home with slug "index"/);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({
        prompt: "Create a responsive design studio website with separate Home, Services and Contact pages.",
        mode: "fullWebsite"
      }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.mode, "fullWebsite");
    assert.equal(data.website.pages.length, 3);
    assert.deepEqual(data.website.pages.map(page => page.slug), ["index", "services", "contact"]);
    assert.equal(data.website.pages[0].sections.length, 2);
    assert.equal(data.website.pages[1].sections.length, 2);
    assert.equal(data.website.pages[2].sections.length, 1);
    assert.equal(data.website.pages[0].sections[0].buttonUrl, "#services");
    assert.equal(data.website.pages[1].sections[1].buttonUrl, "./contact.html");
    const ids = data.website.pages.flatMap(page => [page.id, ...page.sections.map(section => section.id)]);
    assert.equal(new Set(ids).size, ids.length, "normalized page and section IDs must be unique");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("fullCode mode React starter output bundles with the React runtime", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    html: "<div id='root'></div>",
    css: "#root{min-height:100vh}",
    js: "console.log('React starter ready');",
    react: `import React, { useState } from "react";
export default function App() {
  const [count, setCount] = useState(0);
  return <main className="acu-react-starter">
    <h1>Generated React Starter</h1>
    <button type="button" onClick={() => setCount(value => value + 1)}>Clicks: {count}</button>
  </main>;
}`
  };
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a React starter app with a counter", mode: "fullCode" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mode, "fullCode");
    assert.equal(data.customCode.react, generated.react);

    const result = await esbuild({
      stdin: {
        contents: data.customCode.react,
        sourcefile: "GeneratedApp.jsx",
        resolveDir: process.cwd(),
        loader: "jsx"
      },
      bundle: true,
      write: false,
      platform: "browser",
      format: "esm",
      target: "es2022",
      jsx: "automatic"
    });
    assert.equal(result.errors.length, 0);
    assert.equal(result.outputFiles.length, 1);
    const output = result.outputFiles[0].text;
    assert.match(output, /Generated React Starter/);
    assert.match(output, /Clicks:/);
    assert.match(output, /react\/jsx-runtime/);
    assert.doesNotMatch(output, /<main className=/, "JSX must be compiled out of the browser bundle");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("generation client cancellation aborts the upstream Gemini request", async () => {
  const originalFetch = globalThis.fetch;
  const clientController = new AbortController();
  let providerAborted = false;
  let providerStartedResolve;
  const providerStarted = new Promise(resolve => { providerStartedResolve = resolve; });

  globalThis.fetch = async (_url, options) => {
    const providerSignal = options.signal;
    providerStartedResolve();
    return new Promise((_resolve, reject) => {
      if (providerSignal.aborted) {
        providerAborted = true;
        const error = new Error("Aborted");
        error.name = "AbortError";
        reject(error);
        return;
      }
      providerSignal.addEventListener("abort", () => {
        providerAborted = true;
        const error = new Error("Aborted");
        error.name = "AbortError";
        reject(error);
      }, { once: true });
    });
  };

  try {
    const request = new Request("https://example.test/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Create a website", mode: "fullCode" }),
      signal: clientController.signal
    });
    const pendingResponse = onRequestPost({
      request,
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
    });
    await providerStarted;
    clientController.abort();
    const response = await pendingResponse;
    assert.equal(providerAborted, true, "the upstream Gemini fetch must receive the abort");
    assert.equal(response.status, 499, "the Worker should stop processing a client-cancelled request");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("Gemini provider timeout aborts the upstream request and returns HTTP 504", async () => {
  const originalFetch = globalThis.fetch;
  const originalSetTimeout = globalThis.setTimeout;
  let upstreamAborted = false;
  globalThis.setTimeout = (callback, delay, ...args) =>
    originalSetTimeout(callback, delay === 45000 ? 0 : delay, ...args);
  globalThis.fetch = async (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener("abort", () => {
      upstreamAborted = true;
      const error = new Error("Aborted");
      error.name = "AbortError";
      reject(error);
    }, { once: true });
  });

  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(upstreamAborted, true);
    assert.equal(response.status, 504);
    assert.match(data.error, /timed out after 45 seconds/i);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
  }
});

test("malformed Gemini JSON is rejected as an upstream bad-gateway response", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: "{ this is not valid JSON" }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.match(data.error, /not valid JSON/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gemini empty candidate output is rejected with its finish reason", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.match(data.error, /did not return usable content.*MAX_TOKENS/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fullWebsite mode rejects a page set with no usable sections", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    name: "Empty Site",
    theme: {},
    seo: { title: "Empty Site", description: "No usable sections." },
    pages: [{ title: "Home", slug: "index", sections: [null, "invalid"] }]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.match(data.error, /usable website sections/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("generation API rejects a declared request body larger than 64 KiB", async () => {
  const response = await onRequestPost({
    request: new Request("https://example.test/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": String(64 * 1024 + 1) },
      body: JSON.stringify({ prompt: "Create a site" })
    }),
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
  });
  const data = await response.json();
  assert.equal(response.status, 413);
  assert.match(data.error, /request is too large/i);
});

test("generation API rejects prompts over 5000 Unicode characters instead of truncating them", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalled = false;
  globalThis.fetch = async () => { providerCalled = true; throw new Error("Provider must not be called"); };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "😀".repeat(5001), mode: "fullCode" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 413);
    assert.match(data.error, /5,000 characters or fewer/);
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("generation API accepts the exact 5000 Unicode-character prompt boundary", async () => {
  const originalFetch = globalThis.fetch;
  const prompt = "😀".repeat(5000);
  const generated = {
    html: "<main>ok</main>",
    css: "main{display:block}",
    js: "window.generated=true;",
    react: "export default function App(){return <main>ok</main>}"
  };
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.ok(body.contents[0].parts[0].text.includes(prompt));
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt, mode: "fullCode" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fullWebsite schema normalization enforces page, section, item, text, URL and ID bounds", async () => {
  const originalFetch = globalThis.fetch;
  const longUnsafeLink = "https://example.test/" + "a".repeat(2050);
  const longUnsafeImage = "https://cdn.example.test/" + "b".repeat(1500);
  const generated = {
    name: "N".repeat(200),
    theme: { background: "not-a-color", font: "expression(alert(1))" },
    seo: { title: "T".repeat(200), description: "D".repeat(400) },
    pages: Array.from({ length: 10 }, (_, pageIndex) => ({
      title: "P".repeat(140),
      slug: "duplicate",
      sections: Array.from({ length: 25 }, (_, sectionIndex) => ({
        type: "hero",
        title: "S".repeat(200),
        subtitle: "U".repeat(600),
        content: "C".repeat(3500),
        buttonText: "B".repeat(100),
        buttonUrl: longUnsafeLink,
        image: longUnsafeImage,
        items: [...Array.from({ length: 13 }, (_, item) => "I".repeat(350)), { unsafe: true }]
      }))
    }))
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a multi-page website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    const website = data.website;
    assert.equal(website.pages.length, 8);
    assert.equal(website.theme.background, "#ffffff");
    assert.equal(website.theme.font, "Arial, sans-serif");
    assert.equal(website.seo.title.length, 150);
    assert.equal(website.seo.description.length, 300);
    assert.equal(new Set(website.pages.map(page => page.slug)).size, 8);
    for (const page of website.pages) {
      assert.ok(page.title.length <= 100);
      assert.equal(page.sections.length, 20);
      for (const section of page.sections) {
        assert.ok(section.title.length <= 150);
        assert.ok(section.subtitle.length <= 500);
        assert.ok(section.content.length <= 3000);
        assert.ok(section.buttonText.length <= 80);
        assert.equal(section.buttonUrl, "");
        assert.equal(section.image, "");
        assert.equal(section.items.length, 12);
        assert.ok(section.items.every(item => item.length <= 300));
      }
    }
    const ids = website.pages.flatMap(page => [page.id, ...page.sections.map(section => section.id)]);
    assert.equal(new Set(ids).size, ids.length);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fullCode mode rejects every oversized source field instead of returning truncated code", async () => {
  const originalFetch = globalThis.fetch;
  const cases = [
    ["html", 100000],
    ["css", 100000],
    ["js", 50000],
    ["react", 100000]
  ];
  try {
    for (const [field, limit] of cases) {
      const generated = {
        html: "<main>ok</main>",
        css: "body{}",
        js: "window.ready=true;",
        react: "export default function App(){return <main/>}"
      };
      generated[field] = "X".repeat(limit + 1);
      globalThis.fetch = async () => new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
      const response = await onRequestPost({
        request: makeRequest({ prompt: "Create a site", mode: "fullCode" }),
        env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
      });
      const data = await response.json();
      assert.equal(response.status, 502, field + " must reject an oversized source");
      assert.match(data.error, new RegExp("oversized " + field.toUpperCase() + " source code", "i"));
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("generation API accepts a valid request body at the exact 64 KiB boundary", async () => {
  const originalFetch = globalThis.fetch;
  const generated = {
    html: "<main>ok</main>",
    css: "main{display:block}",
    js: "window.generated=true;",
    react: "export default function App(){return <main>ok</main>}"
  };
  const body = { prompt: "Create a site", mode: "fullCode", padding: "" };
  const baseLength = new TextEncoder().encode(JSON.stringify(body)).length;
  body.padding = "p".repeat(64 * 1024 - baseLength);
  const serialized = JSON.stringify(body);
  assert.equal(new TextEncoder().encode(serialized).length, 64 * 1024);

  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: new Request("https://example.test/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Content-Length": String(64 * 1024) },
        body: serialized
      }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("AI revision preserves omitted project theme SEO page and section settings without exposing identity secrets", async () => {
  const originalFetch = globalThis.fetch;
  const ownerKey = "PRIVATE-REVISION-OWNER-KEY-MUST-NOT-LEAK";
  const projectId = "revision-project-id-must-not-leak";
  const currentWebsite = {
    name: "Existing Custom Site",
    projectId,
    ownerKey,
    publishedUrl: "https://published.example.test",
    customDomain: "www.custom.example.test",
    sharedDomain: "custom-shared.example.test",
    hostingProvider: "cloudflare-pages",
    header: { enabled: true, title: "Existing header" },
    footer: { enabled: true, text: "Existing footer" },
    customCode: { html: "<aside>Keep this</aside>", css: ".keep{display:block}", js: "window.keep=true;" },
    customFontNames: ["Acme Display"],
    theme: {
      background: "#101820", surface: "#202830", text: "#f0f0f0",
      accent: "#ff6600", font: '"Acme Display", sans-serif'
    },
    seo: {
      title: "Existing SEO title", description: "Existing SEO description",
      faviconUrl: "https://cdn.example.test/existing-favicon.png", language: "ja"
    },
    pages: [{
      id: "existing-page-home",
      title: "Home",
      slug: "index",
      seoTitle: "Existing page SEO title",
      seoDescription: "Existing page SEO description",
      socialImageUrl: "https://cdn.example.test/existing-share.png",
      noIndex: true,
      sections: [{
        id: "existing-hero-id",
        type: "hero",
        title: "Old hero title",
        subtitle: "Keep this subtitle",
        content: "Keep this body",
        buttonText: "Existing CTA",
        buttonUrl: "https://example.test/existing-cta",
        image: "https://cdn.example.test/existing-hero.png",
        heroBackgroundImage: "https://cdn.example.test/existing-bg.png",
        imageAlt: "Existing landscape",
        backgroundColor: "#334455",
        textColor: "#ffffff",
        textAlign: "left",
        paddingY: 92,
        cornerRadius: 24,
        shadow: "lifted",
        heroOverlayOpacity: 78,
        heroBackgroundPosition: "right top",
        items: ["Existing item"]
      }]
    }]
  };
  const generated = {
    pages: [{
      id: "existing-page-home",
      sections: [{ id: "existing-hero-id", type: "hero", title: "Improved hero title" }]
    }]
  };
  globalThis.fetch = async (_url, options) => {
    const prompt = JSON.parse(options.body).contents[0].parts[0].text;
    assert.match(prompt, /Existing Custom Site/);
    assert.doesNotMatch(prompt, new RegExp(ownerKey));
    assert.doesNotMatch(prompt, new RegExp(projectId));
    assert.doesNotMatch(prompt, /published\.example\.test|custom\.example\.test/);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Only improve the hero title", mode: "reviseWebsite", website: currentWebsite }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.website.name, currentWebsite.name);
    assert.deepEqual(data.website.theme, currentWebsite.theme);
    assert.deepEqual(data.website.seo, currentWebsite.seo);
    assert.equal(data.website.pages[0].id, currentWebsite.pages[0].id);
    assert.equal(data.website.pages[0].slug, currentWebsite.pages[0].slug);
    assert.equal(data.website.pages[0].seoTitle, currentWebsite.pages[0].seoTitle);
    assert.equal(data.website.pages[0].seoDescription, currentWebsite.pages[0].seoDescription);
    assert.equal(data.website.pages[0].socialImageUrl, currentWebsite.pages[0].socialImageUrl);
    assert.equal(data.website.pages[0].noIndex, true);
    const section = data.website.pages[0].sections[0];
    assert.equal(section.id, "existing-hero-id");
    assert.equal(section.title, "Improved hero title");
    assert.equal(section.subtitle, "Keep this subtitle");
    assert.equal(section.content, "Keep this body");
    assert.equal(section.buttonText, "Existing CTA");
    assert.equal(section.buttonUrl, "https://example.test/existing-cta");
    assert.equal(section.image, "https://cdn.example.test/existing-hero.png");
    assert.equal(section.heroBackgroundImage, "https://cdn.example.test/existing-bg.png");
    assert.equal(section.imageAlt, "Existing landscape");
    assert.equal(section.backgroundColor, "#334455");
    assert.equal(section.textColor, "#ffffff");
    assert.equal(section.textAlign, "left");
    assert.equal(section.paddingY, 92);
    assert.equal(section.cornerRadius, 24);
    assert.equal(section.shadow, "lifted");
    assert.equal(section.heroOverlayOpacity, 78);
    assert.equal(section.heroBackgroundPosition, "right top");
    assert.deepEqual(section.items, ["Existing item"]);
    assert.equal(Object.hasOwn(data.website, "projectId"), false);
    assert.equal(Object.hasOwn(data.website, "ownerKey"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("unsupported provider selection fails closed before quota or provider execution", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalled = false;
  globalThis.fetch = async () => { providerCalled = true; throw new Error("Provider must not be called"); };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",
        WEBSITE_AI_PROVIDER: "not-implemented",
        GEMINI_API_KEY: "test-only-key",
        DB: makeQuotaDb()
      }
    });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.match(data.error, /not supported/i);
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("provider error messages redact the configured API key", async () => {
  const originalFetch = globalThis.fetch;
  const apiKey = "test-provider-key-that-must-not-leak";
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { message: "Provider rejected credential " + apiKey }
  }), { status: 401, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a website", mode: "fullWebsite" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: apiKey, DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.match(data.error, /\[redacted\]/);
    assert.equal(data.error.includes(apiKey), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("reviseSelection returns only the selected section patch and preserves omitted section settings", async () => {
  const originalFetch = globalThis.fetch;
  const ownerKey = "SELECTED-EDIT-OWNER-KEY-PRIVATE";
  const projectId = "selected-edit-project-private";
  const website = {
    name: "Selection Test Site",
    projectId,
    ownerKey,
    publishedUrl: "https://published.private.example",
    customDomain: "private.example.test",
    theme: { background: "#101010", surface: "#202020", text: "#fefefe", accent: "#ff5500", font: "Georgia, serif" },
    seo: { title: "Site SEO", description: "Site description", faviconUrl: "https://cdn.example.test/favicon.png", language: "hi-IN" },
    pages: [
      {
        id: "page-home", title: "Home", slug: "index",
        sections: [{
          id: "section-hero", type: "hero", title: "Old hero", subtitle: "Keep subtitle",
          content: "Keep body", buttonText: "Keep CTA", buttonUrl: "https://example.test/cta",
          image: "https://cdn.example.test/hero.png", imageAlt: "Keep alt",
          backgroundColor: "#334455", textColor: "#ffffff", textAlign: "left",
          paddingY: 88, cornerRadius: 26, shadow: "lifted",
          heroOverlayOpacity: 77, heroBackgroundPosition: "right top", items: ["Keep item"]
        }]
      },
      {
        id: "page-about", title: "About", slug: "about",
        sections: [{ id: "section-about", type: "about", title: "Private unrelated page content" }]
      }
    ]
  };
  globalThis.fetch = async (_url, options) => {
    const prompt = JSON.parse(options.body).contents[0].parts[0].text;
    assert.match(prompt, /Old hero/);
    assert.doesNotMatch(prompt, /Private unrelated page content/);
    assert.doesNotMatch(prompt, new RegExp(ownerKey));
    assert.doesNotMatch(prompt, new RegExp(projectId));
    assert.doesNotMatch(prompt, /published\.private\.example|private\.example\.test/);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        section: { id: "section-hero", title: "New selected hero" }
      }) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({
        prompt: "Improve only the hero heading",
        mode: "reviseSelection",
        website,
        selection: { scope: "section", pageId: "page-home", sectionId: "section-hero" }
      }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mode, "reviseSelection");
    assert.equal(data.patch.scope, "section");
    assert.equal(data.patch.pageId, "page-home");
    assert.equal(data.patch.sectionId, "section-hero");
    assert.equal(data.patch.value.title, "New selected hero");
    assert.equal(data.patch.value.subtitle, "Keep subtitle");
    assert.equal(data.patch.value.content, "Keep body");
    assert.equal(data.patch.value.buttonUrl, "https://example.test/cta");
    assert.equal(data.patch.value.paddingY, 88);
    assert.equal(data.patch.value.cornerRadius, 26);
    assert.equal(data.patch.value.shadow, "lifted");
    assert.equal(data.patch.value.heroOverlayOpacity, 77);
    assert.equal(data.patch.value.heroBackgroundPosition, "right top");
    assert.deepEqual(data.patch.value.items, ["Keep item"]);
    assert.equal(Object.hasOwn(data.patch, "website"), false);
    assert.equal(JSON.stringify(data).includes(ownerKey), false);
    assert.equal(JSON.stringify(data).includes(projectId), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reviseSelection page scope returns the selected page and preserves its sections when omitted", async () => {
  const originalFetch = globalThis.fetch;
  const website = {
    name: "Page Selection Test",
    theme: { background: "#ffffff", surface: "#f3f4f6", text: "#172033", accent: "#6c5ce7", font: "Arial, sans-serif" },
    seo: { title: "Page SEO", description: "Description", language: "en" },
    pages: [
      { id: "page-home", title: "Home", slug: "index", sections: [{ id: "section-home", type: "hero", title: "Home hero" }] },
      {
        id: "page-services", title: "Services", slug: "services",
        sections: [
          { id: "section-services-hero", type: "hero", title: "Services hero", content: "Existing service copy" },
          { id: "section-services-list", type: "features", title: "Service list", items: ["A", "B"] }
        ]
      }
    ]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      page: { id: "page-services", title: "Our Services" }
    }) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({
        prompt: "Rename this page",
        mode: "reviseSelection",
        website,
        selection: { scope: "page", pageId: "page-services" }
      }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.patch.scope, "page");
    assert.equal(data.patch.value.id, "page-services");
    assert.equal(data.patch.value.slug, "services");
    assert.equal(data.patch.value.title, "Our Services");
    assert.equal(data.patch.value.sections.length, 2);
    assert.equal(data.patch.value.sections[0].title, "Services hero");
    assert.deepEqual(data.patch.value.sections[1].items, ["A", "B"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reviseSelection rejects missing or stale page and section targets before provider execution", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalled = false;
  globalThis.fetch = async () => { providerCalled = true; throw new Error("Provider must not be called"); };
  const website = { name: "Selection", pages: [{ id: "page-one", title: "One", slug: "index", sections: [{ id: "section-one", type: "hero", title: "Hero" }] }] };
  try {
    const missingPage = await onRequestPost({
      request: makeRequest({ prompt: "Edit", mode: "reviseSelection", website, selection: { scope: "page", pageId: "missing" } }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    assert.equal(missingPage.status, 404);
    const missingSection = await onRequestPost({
      request: makeRequest({ prompt: "Edit", mode: "reviseSelection", website, selection: { scope: "section", pageId: "page-one", sectionId: "missing" } }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    assert.equal(missingSection.status, 404);
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("qualityReview returns only allowlisted text suggestions for existing targets", async () => {
  const originalFetch = globalThis.fetch;
  const ownerKey = "QUALITY-REVIEW-OWNER-KEY-PRIVATE";
  const projectId = "quality-review-project-private";
  const website = {
    name: "Quality Review Site",
    projectId, ownerKey,
    publishedUrl: "https://private-published.example.test",
    customDomain: "private-domain.example.test",
    seo: { title: "Site title", description: "Site description", language: "en" },
    pages: [{
      id: "page-home", title: "Home", slug: "index", seoTitle: "Home", seoDescription: "Home page",
      sections: [{
        id: "section-hero", type: "hero", title: "Welcome", subtitle: "Hello",
        content: "We offer useful services.", buttonText: "Contact",
        image: "https://private-cdn.example.test/image.png", imageAlt: ""
      }]
    }]
  };
  globalThis.fetch = async (_url, options) => {
    const providerBody = JSON.parse(options.body);
    const prompt = providerBody.contents[0].parts[0].text;
    assert.match(prompt, /quality and accessibility reviewer/i);
    assert.match(prompt, /page-home/);
    assert.doesNotMatch(prompt, new RegExp(ownerKey));
    assert.doesNotMatch(prompt, new RegExp(projectId));
    assert.doesNotMatch(prompt, /private-published|private-domain|private-cdn/);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ findings: [
        { scope: "page", pageId: "page-home", field: "seoTitle", suggestedValue: "Welcome | Quality Review Site", severity: "medium", reason: "Make the page topic clearer." },
        { scope: "section", pageId: "page-home", sectionId: "section-hero", field: "imageAlt", suggestedValue: "A welcoming hero image", severity: "low", reason: "Provide a text alternative." },
        { scope: "section", pageId: "page-home", sectionId: "section-hero", field: "buttonUrl", suggestedValue: "https://attacker.example", severity: "high", reason: "Unsafe field." },
        { scope: "page", pageId: "not-a-real-page", field: "seoTitle", suggestedValue: "Wrong target" },
        { scope: "section", pageId: "page-home", sectionId: "missing-section", field: "title", suggestedValue: "Wrong section" }
      ] }) }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Review website quality and accessibility.", mode: "qualityReview", website }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mode, "qualityReview");
    assert.equal(data.findings.length, 2);
    assert.deepEqual(data.findings.map(item => item.field), ["seoTitle", "imageAlt"]);
    assert.equal(data.findings[0].currentValue, "Home");
    assert.equal(data.findings[1].currentValue, "");
    assert.equal(JSON.stringify(data).includes(ownerKey), false);
    assert.equal(JSON.stringify(data).includes(projectId), false);
    assert.equal(data.findings.some(item => item.field === "buttonUrl"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("qualityReview drops unknown targets and disallowed fields and caps returned findings", async () => {
  const originalFetch = globalThis.fetch;
  const website = {
    name: "Bounded Review",
    pages: [{ id: "page-one", title: "One", slug: "index", sections: [{ id: "section-one", type: "hero", title: "Title" }] }]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ findings: [
      { scope: "page", pageId: "page-one", field: "seoDescription", suggestedValue: "A clearer description" },
      { scope: "page", pageId: "page-one", field: "ownerKey", suggestedValue: "overwrite" },
      { scope: "section", pageId: "page-one", sectionId: "unknown", field: "title", suggestedValue: "Unknown" }
    ] }) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Review", mode: "qualityReview", website }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.findings.length, 1);
    assert.equal(data.findings[0].field, "seoDescription");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("provider health endpoint reports configuration only without exposing secrets or calling Gemini", async () => {
  const originalFetch = globalThis.fetch;
  let providerCalled = false;
  globalThis.fetch = async () => { providerCalled = true; throw new Error("Health check must not call provider"); };
  try {
    const ready = await onRequestGet({ env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",
      GEMINI_API_KEY: "health-test-secret",
      GEMINI_MODEL: "gemini-test"
    } });
    const readyData = await ready.json();
    assert.equal(ready.status, 200);
    assert.equal(readyData.providerStatus, "configured");
    assert.equal(readyData.providerHealth, "configuration_only");
    assert.equal(readyData.model, "gemini-test");
    assert.equal(readyData.retryPolicy.maxRetries, 2);
    assert.equal(readyData.retryPolicy.rateLimitAutoRetry, false);
    assert.equal(readyData.automaticProviderFallback, false);
    assert.doesNotMatch(JSON.stringify(readyData), /health-test-secret/);

    const missing = await onRequestGet({ env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",} });
    assert.equal((await missing.json()).providerStatus, "unconfigured");
    assert.equal(providerCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gemini retries transient 503 responses at most twice and reports retry count", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls < 3) {
      return new Response(JSON.stringify({ error: { message: "Temporary provider outage" } }), {
        status: 503,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        siteName: "Retry Site", heading: "Ready", description: "Recovered", buttonText: "Go"
      }) }] } }],
      usageMetadata: {
        promptTokenCount: 120,
        candidatesTokenCount: 80,
        thoughtsTokenCount: 20,
        totalTokenCount: 220,
        cachedContentTokenCount: 10
      }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a retry test site" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",
        GEMINI_API_KEY: "test-only-key",
        GEMINI_MODEL: "gemini-test",
        GEMINI_INPUT_USD_PER_MILLION_TOKENS: "0.5",
        GEMINI_OUTPUT_USD_PER_MILLION_TOKENS: "1.5",
        DB: makeQuotaDb()
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(calls, 3);
    assert.equal(data.usage.provider.provider, "gemini");
    assert.equal(data.usage.provider.status, "healthy");
    assert.equal(data.usage.provider.retries, 2);
    assert.deepEqual(data.usage.provider.costTelemetry, {
      inputTokens: 120,
      outputTokens: 100,
      totalTokens: 220,
      cachedInputTokens: 10,
      thoughtsTokens: 20,
      estimatedCostUsd: 0.00021,
      costEstimateStatus: "estimated_from_configured_rates"
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cost telemetry omits price estimates when rates are not configured", async () => {
  const originalFetch = globalThis.fetch;
  const originalInfo = console.info;
  const logs = [];
  console.info = (...args) => logs.push(args.join(" "));
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      siteName: "Telemetry Site", heading: "Hello", description: "Safe", buttonText: "Open"
    }) }] } }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "private prompt text that must not appear in logs" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "never-log-this-api-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.usage.provider.costTelemetry.inputTokens, 10);
    assert.equal(data.usage.provider.costTelemetry.outputTokens, 5);
    assert.equal(data.usage.provider.costTelemetry.estimatedCostUsd, null);
    assert.equal(data.usage.provider.costTelemetry.costEstimateStatus, "pricing_not_configured");
    assert.equal(logs.length, 1);
    assert.doesNotMatch(logs.join(" "), /private prompt text|never-log-this-api-key|Owner Key|projectId/i);
    assert.match(logs.join(" "), /"inputTokens":10/);
  } finally {
    globalThis.fetch = originalFetch;
    console.info = originalInfo;
  }
});

test("cost telemetry rejects invalid token counts and invalid pricing rates", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      siteName: "Telemetry Site", heading: "Hello", description: "Safe", buttonText: "Open"
    }) }] } }],
    usageMetadata: { promptTokenCount: -5, candidatesTokenCount: "not-a-number", totalTokenCount: 1.5 }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Cost telemetry invalid input test" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true",
        GEMINI_API_KEY: "test-only-key",
        GEMINI_INPUT_USD_PER_MILLION_TOKENS: "NaN",
        GEMINI_OUTPUT_USD_PER_MILLION_TOKENS: "-1",
        DB: makeQuotaDb()
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.usage.provider.costTelemetry.inputTokens, null);
    assert.equal(data.usage.provider.costTelemetry.outputTokens, null);
    assert.equal(data.usage.provider.costTelemetry.totalTokens, null);
    assert.equal(data.usage.provider.costTelemetry.estimatedCostUsd, null);
    assert.equal(data.usage.provider.costTelemetry.costEstimateStatus, "token_usage_unavailable");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gemini does not automatically retry rate limits and preserves Retry-After", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ error: { message: "Gemini rate limit reached" } }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": "30" }
    });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create a rate limit test site" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 429);
    assert.equal(calls, 1);
    assert.match(data.error, /rate limit/i);
    assert.equal(data.details.providerStatus, 429);
    assert.equal(response.headers.get("Retry-After"), "30");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gemini transient provider errors expose a bounded retry count and safe status", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ error: { message: "Service unavailable" } }), {
      status: 503,
      headers: { "Content-Type": "application/json" }
    });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: "Create an unavailable provider test" }),
      env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", DB: makeQuotaDb() }
    });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(calls, 3);
    assert.equal(data.details.providerStatus, 503);
    assert.equal(data.details.retryCount, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
