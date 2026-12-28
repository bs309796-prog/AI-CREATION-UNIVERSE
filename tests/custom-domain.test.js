import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/custom-domain.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

function makeRequest(body) {
  return new Request("https://example.test/api/custom-domain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

async function makeDb() {
  const owner_key_hash = await sha256Hex(OWNER_KEY);
  return {
    prepare() {
      return {
        bind() {
          return {
            async first() { return { owner_key_hash }; }
          };
        }
      };
    }
  };
}

const validBody = {
  projectId: PROJECT_ID,
  ownerKey: OWNER_KEY,
  projectName: "Demo Site",
  domain: "www.example.com"
};

test("custom-domain mutations are blocked on Preview until D1 isolation is enabled", async () => {
  const request = new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/custom-domain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  const response = await onRequestPost({ request, env: {} });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /isolated Preview D1/);
});

test("custom domain API attaches a domain to the published Pages project", async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = "";
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer test-pages-token");
    const body = JSON.parse(options.body);
    assert.equal(body.name, "www.example.com");
    return new Response(JSON.stringify({
      success: true,
      result: {
        name: "www.example.com",
        status: "pending",
        validation_data: { method: "http", status: "pending" },
        verification_data: { status: "pending" }
      }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.domain, "www.example.com");
    assert.equal(data.status, "pending");
    assert.deepEqual(data.validation, { method: "http", status: "pending" });
    assert.deepEqual(data.verification, { status: "pending" });
    assert.equal(data.cnameTarget, "acu-site-123e4567.pages.dev");
    assert.ok(calledUrl.endsWith("/pages/projects/acu-site-123e4567/domains"));
    assert.doesNotMatch(calledUrl, /dns_records/i, "custom-domain setup must not mutate DNS records automatically");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API checks verification status", async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = "";
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    assert.equal(options.method, "GET");
    return new Response(JSON.stringify({
      success: true,
      result: { name: "www.example.com", status: "active" }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, action: "status" }),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.status, "active");
    assert.ok(calledUrl.endsWith("/domains/www.example.com"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API retries verification", async () => {
  const originalFetch = globalThis.fetch;
  let calledMethod = "";
  globalThis.fetch = async (url, options) => {
    calledMethod = options.method;
    assert.ok(String(url).endsWith("/domains/www.example.com"));
    assert.equal(options.body, undefined);
    return new Response(JSON.stringify({
      success: true,
      result: { name: "www.example.com", status: "pending" }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, action: "retry" }),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(calledMethod, "PATCH");
    assert.equal(data.status, "pending");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API preserves Cloudflare rate limits and safe retry guidance", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: false,
    errors: [{ message: "Rate limit exceeded" }]
  }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": "30" }
  });
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "30");
    assert.equal(data.success, false);
    assert.equal(data.error, "Rate limit exceeded");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain verification retry respects Retry-After and never retries automatically", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  let calledUrl = "";
  globalThis.fetch = async (url, options) => {
    calls += 1;
    calledUrl = String(url);
    assert.equal(options.method, "PATCH");
    assert.equal(options.body, undefined);
    return new Response(JSON.stringify({
      success: false,
      errors: [{ message: "Rate limit exceeded" }]
    }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": "45" }
    });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, action: "retry" }),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "45");
    assert.equal(data.success, false);
    assert.match(data.error, /rate limit/i);
    assert.equal(calls, 1, "the API must not repeat a rate-limited retry request");
    assert.ok(calledUrl.endsWith("/domains/www.example.com"));
    assert.doesNotMatch(calledUrl, /dns_records/i, "verification retry must not mutate DNS records");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain verification retry maps upstream failures without hidden retries", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    calls += 1;
    assert.equal(options.method, "PATCH");
    return new Response(JSON.stringify({
      success: false,
      errors: [{ message: "Upstream unavailable" }]
    }), { status: 503, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, action: "retry" }),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(data.success, false);
    assert.match(data.error, /temporarily unavailable/i);
    assert.equal(calls, 1, "the API must not repeat an upstream-failed retry request");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API maps temporary Cloudflare outages to service unavailable", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: false,
    errors: [{ message: "Upstream unavailable" }]
  }), { status: 503, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.match(data.error, /temporarily unavailable/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API rejects URLs and invalid hostnames", async () => {
  const response = await onRequestPost({
    request: makeRequest({ ...validBody, domain: "https://www.example.com/path" }),
    env: {
      DB: await makeDb(),
      CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
      CLOUDFLARE_API_TOKEN: "test-pages-token"
    }
  });
  assert.equal(response.status, 400);
});

test("custom domain API rejects malformed JSON", async () => {
  const response = await onRequestPost({
    request: new Request("https://example.test/api/custom-domain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{"
    }),
    env: {
      DB: await makeDb(),
      CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
      CLOUDFLARE_API_TOKEN: "test-pages-token"
    }
  });
  assert.equal(response.status, 400);
});

test("custom domain API rejects oversized requests", async () => {
  const response = await onRequestPost({
    request: new Request("https://example.test/api/custom-domain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validBody, extra: "x".repeat(9000) })
    }),
    env: {
      DB: await makeDb(),
      CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
      CLOUDFLARE_API_TOKEN: "test-pages-token"
    }
  });
  assert.equal(response.status, 413);
});

test("custom domain API requires Pages credentials", async () => {
  const response = await onRequestPost({
    request: makeRequest(validBody),
    env: { DB: await makeDb() }
  });
  assert.equal(response.status, 503);
});


test("custom domain API fails closed when Cloudflare omits the domain record", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ success: true, result: null }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.equal(data.success, false);
    assert.match(data.error, /incomplete, mismatched, or unrecognized domain record/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API rejects a Cloudflare record for a different hostname", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true,
    result: { name: "attacker.example.net", status: "active" }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.equal(data.success, false);
    assert.match(data.error, /incomplete, mismatched, or unrecognized domain record/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("custom domain API fails closed for an unknown Cloudflare domain status", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true,
    result: { name: "www.example.com", status: "mystery" }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, action: "status" }),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.equal(data.success, false);
    assert.match(data.error, /unrecognized domain record/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("custom domain API removes a domain from the authenticated Pages project", async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = "";
  let calledMethod = "";
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    calledMethod = options.method;
    assert.equal(options.headers.Authorization, "Bearer test-pages-token");
    assert.equal(options.body, undefined);
    return new Response(JSON.stringify({ success: true, result: null }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, action: "remove" }),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.domain, "www.example.com");
    assert.equal(data.status, "removed");
    assert.equal(calledMethod, "DELETE");
    assert.ok(calledUrl.endsWith("/domains/www.example.com"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
