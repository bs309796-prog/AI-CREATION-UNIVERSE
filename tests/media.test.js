import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../functions/api/media.js";

function request(body) {
  return new Request("https://acu.test/api/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("image generation sends Nano Banana request and returns generated image data", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const sent = JSON.parse(options.body);
    assert.equal(sent.model, "gemini-3.1-flash-image");
    assert.equal(sent.response_format.aspect_ratio, "16:9");
    return Response.json({ steps: [{ type: "model_output", content: [{ type: "image", mime_type: "image/png", data: "aGVsbG8=" }] }] });
  };
  try {
    const response = await onRequestPost({ request: request({ type: "image", prompt: "A blue glass planet", aspectRatio: "16:9", resolution: "2K" }), env: { GEMINI_API_KEY: "test-key" } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.type, "image");
    assert.equal(data.data, "aGVsbG8=");
  } finally { globalThis.fetch = original; }
});

test("voice generation sends TTS model, voice and style", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const sent = JSON.parse(options.body);
    assert.equal(sent.model, "gemini-3.8-flash-tts");
    assert.equal(sent.generation_config.speech_config[0].voice, "Puck");
    assert.equal(sent.input[0].content[0].annotations[0].style, "Dramatic storytelling");
    return Response.json({ steps: [{ type: "model_output", content: [{ type: "audio", mime_type: "audio/wav", data: "YXVkaW8=" }] }] });
  };
  try {
    const response = await onRequestPost({ request: request({ type: "voice", prompt: "नमस्ते दुनिया", voice: "Puck", voiceStyle: "Dramatic storytelling" }), env: { GEMINI_API_KEY: "test-key" } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mimeType, "audio/wav");
    assert.equal(data.data, "YXVkaW8=");
  } finally { globalThis.fetch = original; }
});

test("video generation returns actual mp4 response data", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const sent = JSON.parse(options.body);
    assert.equal(sent.model, "gemini-omni-1.2-flash");
    assert.equal(sent.response_format.resolution, "720p");
    return Response.json({ steps: [{ type: "model_output", content: [{ type: "video", mime_type: "video/mp4", data: "dmlkZW8=" }] }] });
  };
  try {
    const response = await onRequestPost({ request: request({ type: "video", prompt: "A cinematic sunrise over Jaipur", resolution: "720p" }), env: { GEMINI_API_KEY: "test-key" } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.type, "video");
    assert.equal(data.mimeType, "video/mp4");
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
  const configured = await onRequestGet({ env: { GEMINI_API_KEY: "test-key" } });
  const configuredData = await configured.json();
  assert.equal(configuredData.configured, true);
  assert.equal(configuredData.models.image, "gemini-3.1-flash-image");
  assert.equal(configuredData.models.video, "gemini-omni-1.2-flash");

  const missing = await onRequestGet({ env: {} });
  const missingData = await missing.json();
  assert.equal(missingData.configured, false);
});
