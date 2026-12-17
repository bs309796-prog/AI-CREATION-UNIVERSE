import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { onRequestGet, onRequestPost } from "../functions/api/media.js";

function database(changes = 1) {
  return { prepare() { return { bind() { return { run: async () => ({ success: true, meta: { changes } }) }; }, run: async () => ({ success: true }) }; } };
}

function request(body, extraHeaders = {}) {
  return new Request("https://acu.test/api/media", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.10", ...extraHeaders },
    body: JSON.stringify(body)
  });
}

test("image generation uses Cloudflare Workers AI free-tier binding", async () => {
  const AI = { run: async (model, input) => {
    assert.equal(model, "@cf/black-forest-labs/flux-1-schnell");
    assert.equal(input.prompt, "A blue glass planet");
    assert.equal(input.steps, 4);
    return { image: "aGVsbG8=" };
  } };
  try {
    const response = await onRequestPost({ request: request({ type: "image", prompt: "A blue glass planet" }), env: { AI, DB: database() } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.type, "image");
    assert.equal(data.data, "aGVsbG8=");
    assert.equal(data.model, "@cf/black-forest-labs/flux-1-schnell");
  } finally {}
});

test("voice generation uses Gemini generateContent TTS schema", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const sent = JSON.parse(options.body);
    assert.match(url, /gemini-3\.8-flash-lite-tts:generateContent$/);
    assert.equal(sent.contents[0].parts[0].text, "नमस्ते दुनिया");
    assert.equal(sent.contents[0].parts[0].speechMetadata.style, "Dramatic storytelling");
    assert.equal(sent.generationConfig.responseModalities[0], "AUDIO");
    assert.equal(sent.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Puck");
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ inlineData: { mimeType: "audio/wav", data: "UklGRg==" } }] } }] });
  };
  try {
    const response = await onRequestPost({ request: request({ type: "voice", prompt: "नमस्ते दुनिया", voice: "Puck", voiceStyle: "Dramatic storytelling" }), env: { GEMINI_API_KEY: "test-key", DB: database() } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mimeType, "audio/wav");
    assert.equal(data.data, "UklGRg==");
  } finally { globalThis.fetch = original; }
});

test("video generation starts a background job and retrieves the completed mp4", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    if (calls === 1) {
      const sent = JSON.parse(options.body);
      assert.equal(sent.model, "gemini-omni-1.2-flash");
      assert.equal(sent.background, true);
      assert.equal(sent.store, true);
      assert.equal(sent.response_format.resolution, "720p");
      return Response.json({ id: "v1_12345678", status: "in_progress", model: "gemini-omni-1.2-flash" });
    }
    assert.match(url, /\/v1beta\/interactions\/v1_12345678$/);
    return Response.json({ id: "v1_12345678", status: "completed", model: "gemini-omni-1.2-flash", steps: [{ type: "model_output", content: [{ type: "video", mime_type: "video/mp4", data: "dmlkZW8=" }] }] });
  };
  try {
    const env = { GEMINI_API_KEY: "test-key", DB: database() };
    const started = await onRequestPost({ request: request({ type: "video", prompt: "A cinematic sunrise over Jaipur", resolution: "720p" }), env });
    const job = await started.json();
    assert.equal(started.status, 202);
    assert.equal(job.status, "processing");
    const completed = await onRequestGet({ request: new Request("https://acu.test/api/media?id=v1_12345678"), env });
    const data = await completed.json();
    assert.equal(completed.status, 200);
    assert.equal(data.type, "video");
    assert.equal(data.mimeType, "video/mp4");
    assert.equal(data.data, "dmlkZW8=");
  } finally { globalThis.fetch = original; }
});

test("media API rejects missing key, invalid type and empty prompt", async () => {
  const missing = await onRequestPost({ request: request({ type: "image", prompt: "A tree" }), env: {} });
  assert.equal(missing.status, 503);
  const invalid = await onRequestPost({ request: request({ type: "audio", prompt: "Hello" }), env: { GEMINI_API_KEY: "test-key" } });
  assert.equal(invalid.status, 400);
  const empty = await onRequestPost({ request: request({ type: "voice", prompt: " " }), env: { GEMINI_API_KEY: "test-key" } });
  assert.equal(empty.status, 400);
});

test("media status reports whether the server key is configured", async () => {
  const configured = await onRequestGet({ request: new Request("https://acu.test/api/media"), env: { GEMINI_API_KEY: "test-key" } });
  const configuredData = await configured.json();
  assert.equal(configuredData.configured.image, false);
  assert.equal(configuredData.configured.voice, true);
  assert.equal(configuredData.models.image, "@cf/black-forest-labs/flux-1-schnell");
  assert.equal(configuredData.models.video, "gemini-omni-1.2-flash");

  const missing = await onRequestGet({ request: new Request("https://acu.test/api/media"), env: {} });
  const missingData = await missing.json();
  assert.deepEqual(missingData.configured, { image: false, video: false, voice: false });
});

test("raw Gemini PCM speech is wrapped in a browser-playable WAV container", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AQACAA==" } }] } }]
  });
  try {
    const response = await onRequestPost({ request: request({ type: "voice", prompt: "Test narration" }), env: { GEMINI_API_KEY: "test-key", DB: database() } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mimeType, "audio/wav");
    assert.equal(atob(data.data).slice(0, 4), "RIFF");
  } finally {
    globalThis.fetch = original;
  }
});

test("media API enforces per-IP daily limits through D1", async () => {
  const AI = { run: async () => ({ image: "aGVsbG8=" }) };
  const response = await onRequestPost({
    request: request({ type: "image", prompt: "A tree" }),
    env: { AI, DB: database(0) }
  });
  const data = await response.json();
  assert.equal(response.status, 429);
  assert.match(data.error, /limit/);
});

test("media quota rejects spoofed forwarded IP when the trusted Cloudflare IP is absent", async () => {
  const response = await onRequestPost({
    request: request({ type: "image", prompt: "A tree" }, {
      "CF-Connecting-IP": "",
      "X-Forwarded-For": "198.51.100.77"
    }),
    env: { AI: { run: async () => ({ image: "aGVsbG8=" }) }, DB: database() }
  });
  assert.equal(response.status, 503);
  const data = await response.json();
  assert.match(data.error, /Trusted client IP/);
});

test("media quota identity uses the Cloudflare edge IP and ignores forwarded IP", async () => {
  const bound = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          bound.push({ sql, args });
          return { run: async () => ({ success: true, meta: { changes: 1 } }) };
        },
        run: async () => ({ success: true })
      };
    }
  };
  const response = await onRequestPost({
    request: request({ type: "image", prompt: "A tree" }, {
      "CF-Connecting-IP": "203.0.113.10",
      "X-Forwarded-For": "198.51.100.77"
    }),
    env: { AI: { run: async () => ({ image: "aGVsbG8=" }) }, DB }
  });
  assert.equal(response.status, 200);
  const quotaWrite = bound.find(item => item.sql.includes("INSERT INTO acu_media_usage"));
  assert.ok(quotaWrite);
  const expected = createHash("sha256").update("203.0.113.10").digest("hex");
  const spoofed = createHash("sha256").update("198.51.100.77").digest("hex");
  assert.equal(quotaWrite.args[0], expected);
  assert.notEqual(quotaWrite.args[0], spoofed);
});

test("media generation fails closed when the D1 quota database is unavailable", async () => {
  const response = await onRequestPost({
    request: request({ type: "voice", prompt: "Hello" }),
    env: { GEMINI_API_KEY: "test-key" }
  });
  assert.equal(response.status, 503);
});

test("Media generation blocks Preview quota writes to shared D1", async () => {
  const previewRequest = new Request("https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/media", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "image", prompt: "A blue glass planet" })
  });
  const response = await onRequestPost({ request: previewRequest, env: { DB: database(), AI: { run: async () => ({ image: "aGVsbG8=" }) } } });
  assert.equal(response.status, 503);
});
