import { previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODELS = {
  image: "@cf/black-forest-labs/flux-1-schnell",
  video: "gemini-omni-1.2-flash",
  voice: "gemini-3.8-flash-lite-tts"
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function outputBlock(payload, type) {
  if (type === "image" && payload?.output_image?.data) return payload.output_image;
  if (type === "video" && payload?.output_video?.data) return payload.output_video;
  if (type === "audio" && payload?.output_audio?.data) return payload.output_audio;
  const blocks = (Array.isArray(payload?.steps) ? payload.steps : [])
    .filter(step => step?.type === "model_output")
    .flatMap(step => Array.isArray(step.content) ? step.content : []);
  return blocks.reverse().find(block => block?.type === type && typeof block.data === "string");
}



async function consumeMediaQuota(env, request, type) {
  if (!env?.DB) return { ok: false, status: 503, error: "Media quota database is not configured. Check the D1 binding named DB." };
  // CF-Connecting-IP is set by Cloudflare at the edge. Never trust X-Forwarded-For
  // for quota identity: callers can supply it and rotate values to evade limits.
  const ip = request.headers.get("CF-Connecting-IP")?.trim();
  if (!ip) return { ok: false, status: 503, error: "Trusted client IP is unavailable. Media generation is paused to protect the daily quota." };
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const ipHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const day = new Date().toISOString().slice(0, 10);
  const limit = type === "video" ? 1 : 5;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS acu_media_usage (ip_hash TEXT NOT NULL, usage_day TEXT NOT NULL, media_type TEXT NOT NULL, request_count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ip_hash, usage_day, media_type))").run();
    const result = await env.DB.prepare("INSERT INTO acu_media_usage (ip_hash, usage_day, media_type, request_count) VALUES (?1, ?2, ?3, 1) ON CONFLICT(ip_hash, usage_day, media_type) DO UPDATE SET request_count = request_count + 1 WHERE request_count < ?4")
      .bind(ipHash, day, type, limit).run();
    if (result?.meta?.changes === 0) {
      return { ok: false, status: 429, error: `आज की ${type} generation limit पूरी हो गई है। कृपया कल फिर कोशिश करें।` };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 503, error: "Media quota check unavailable. Request सुरक्षित रखने के लिए generation रोक दी गई है।" };
  }
}

function pcmToWavBase64(base64, mimeType) {
  if (!/audio\/(?:pcm|l16)/i.test(mimeType || "")) return base64;
  const rate = Number((mimeType.match(/rate=(\d+)/i) || [])[1]) || 24000;
  const binary = atob(base64);
  const pcm = Uint8Array.from(binary, character => character.charCodeAt(0));
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  write(0, "RIFF"); view.setUint32(4, 36 + pcm.length, true); write(8, "WAVE"); write(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, pcm.length, true);
  const wav = new Uint8Array(44 + pcm.length); wav.set(new Uint8Array(header), 0); wav.set(pcm, 44);
  let encoded = "";
  for (let offset = 0; offset < wav.length; offset += 0x8000) encoded += String.fromCharCode(...wav.subarray(offset, offset + 0x8000));
  return btoa(encoded);
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return json(previewDatabaseIsolationError(), 503);
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 16000) {
    return json({ success: false, error: "Request बहुत बड़ी है। Prompt छोटा करें।" }, 413);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: "Request JSON सही नहीं है।" }, 400);
  }

  const type = body?.type;
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!["image", "video", "voice"].includes(type)) {
    return json({ success: false, error: "अमान्य media type." }, 400);
  }
  const maxPrompt = type === "image" ? 2048 : type === "voice" ? 8000 : 4000;
  if (!prompt || prompt.length > maxPrompt) {
    return json({ success: false, error: `Prompt 1 से ${maxPrompt} characters के बीच होना चाहिए।` }, 400);
  }

  const quota = await consumeMediaQuota(env, request, type);
  if (!quota.ok) return json({ success: false, error: quota.error }, quota.status);

  if (type === "image") {
    if (typeof env?.AI?.run !== "function") {
      return json({ success: false, error: "Cloudflare Workers AI binding अभी कनेक्ट नहीं है। Pages Settings में AI binding जोड़कर redeploy करें।" }, 503);
    }
    try {
      const generated = await env.AI.run(MODELS.image, { prompt, steps: 4 });
      if (!generated?.image || typeof generated.image !== "string") {
        return json({ success: false, error: "Cloudflare AI ने image data नहीं लौटाया। Daily quota या model availability जाँचें।" }, 502);
      }
      if (generated.image.length > 18_000_000) {
        return json({ success: false, error: "Generated image response limit से बड़ी है। छोटा prompt आज़माएँ।" }, 413);
      }
      return json({ success: true, type: "image", model: MODELS.image, mimeType: "image/jpeg", data: generated.image });
    } catch (error) {
      return json({ success: false, error: (error?.message || "Cloudflare Workers AI image generation failed.").slice(0, 700) }, 502);
    }
  }

  if (!env?.GEMINI_API_KEY) {
    return json({ success: false, error: "Cloudflare में GEMINI_API_KEY secret सेट नहीं है। यह key केवल server-side रखी जाती है।" }, 503);
  }

  const model = typeof env[`GEMINI_${type.toUpperCase()}_MODEL`] === "string"
    ? env[`GEMINI_${type.toUpperCase()}_MODEL`].trim().slice(0, 100)
    : MODELS[type];
  const aspectRatio = ["1:1", "16:9", "9:16", "4:3", "3:2"].includes(body.aspectRatio)
    ? body.aspectRatio
    : "16:9";

  let payload;
  if (type === "image") {
    const imageSize = ["1K", "2K", "4K"].includes(body.resolution) ? body.resolution : "1K";
    payload = {
      model,
      input: prompt,
      response_format: {
        type: "image",
        mime_type: "image/png",
        aspect_ratio: aspectRatio,
        image_size: imageSize
      }
    };
  } else if (type === "video") {
    const resolution = ["360p", "720p", "1080p", "4k"].includes(body.resolution)
      ? body.resolution
      : "360p";
    payload = {
      model,
      input: prompt,
      background: true,
      store: true,
      response_format: {
        type: "video",
        aspect_ratio: aspectRatio === "9:16" ? "9:16" : "16:9",
        resolution,
        duration: "6s"
      }
    };
  } else {
    const voices = ["Kore", "Puck", "Charon", "Aoede", "Fenrir", "Zephyr", "Leda", "Orus"];
    const voice = voices.includes(body.voice) ? body.voice : "Kore";
    const style = typeof body.voiceStyle === "string"
      ? body.voiceStyle.trim().slice(0, 160)
      : "Natural narration";
    payload = {
      contents: [{
        parts: [{
          text: prompt,
          speechMetadata: { style }
        }]
      }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice }
          }
        }
      }
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  let upstream;
  let result;
  try {
    const endpoint = type === "voice" ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent` : ENDPOINT;
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
        ...(type === "voice" ? {} : { "Api-Revision": "2026-05-20" })
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    result = await upstream.json();
  } catch (error) {
    if (error?.name === "AbortError") {
      return json({ success: false, error: "Generation में समय अधिक लग रहा है। कृपया थोड़ी देर बाद दोबारा कोशिश करें।" }, 504);
    }
    return json({ success: false, error: "Gemini service से संपर्क नहीं हो पाया।" }, 502);
  } finally {
    clearTimeout(timeout);
  }

  if (type === "video" && upstream.ok && result?.id && result?.status !== "completed") {
    return json({ success: true, type: "video", status: "processing", interactionId: result.id, model }, 202);
  }

  if (!upstream.ok) {
    const providerMessage = result?.error?.message || `Gemini request failed (${upstream.status}).`;
    return json({
      success: false,
      error: providerMessage.slice(0, 700),
      providerStatus: upstream.status,
      model
    }, upstream.status === 429 ? 429 : 502);
  }

  let block;
  if (type === "voice") {
    const candidate = result?.candidates?.[0];
    if (candidate?.finishReason && candidate.finishReason !== "STOP") {
      return json({ success: false, error: (candidate.finishMessage || `Speech generation ended with ${candidate.finishReason}.`).slice(0, 500), model }, 502);
    }
    const inline = candidate?.content?.parts?.find(part => part?.inlineData?.data)?.inlineData;
    block = inline ? { data: inline.data, mime_type: inline.mimeType } : null;
  } else {
    block = outputBlock(result, type);
  }
  if (!block?.data) {
    return json({ success: false, error: "Gemini ने usable media output नहीं लौटाया। Model access और API response जाँचें।", model }, 502);
  }
  if (block.data.length > 18_000_000) {
    return json({ success: false, error: "Generated file इस workspace की response limit से बड़ी है। कम resolution चुनें।" }, 413);
  }

  let mimeType = typeof block.mime_type === "string" ? block.mime_type : type === "image" ? "image/jpeg" : type === "video" ? "video/mp4" : "audio/wav";
  let mediaData = block.data;
  if (type === "voice" && /audio\/(?:pcm|l16)/i.test(mimeType)) { mediaData = pcmToWavBase64(mediaData, mimeType); mimeType = "audio/wav"; }
  return json({ success: true, type, model, mimeType, data: mediaData });
}

export async function onRequestGet({ request, env }) {
  const interactionId = new URL(request.url).searchParams.get("id");
  if (interactionId) {
    if (!/^v1_[A-Za-z0-9_-]{8,180}$/.test(interactionId)) {
      return json({ success: false, error: "Invalid video job ID." }, 400);
    }
    if (!env?.GEMINI_API_KEY) {
      return json({ success: false, error: "GEMINI_API_KEY secret is not configured." }, 503);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let upstream;
    let result;
    try {
      upstream = await fetch(`${ENDPOINT}/${encodeURIComponent(interactionId)}`, {
        headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Api-Revision": "2026-05-20" },
        signal: controller.signal
      });
      result = await upstream.json();
    } catch {
      return json({ success: false, error: "Video job status could not be checked. Please retry." }, 502);
    } finally {
      clearTimeout(timeout);
    }
    if (!upstream.ok) {
      return json({ success: false, error: (result?.error?.message || "Video job lookup failed.").slice(0, 500) }, 502);
    }
    if (result?.status === "failed" || result?.status === "cancelled") {
      return json({ success: false, error: (result?.error?.message || "Video generation failed.").slice(0, 500), status: result.status }, 502);
    }
    if (result?.status !== "completed") {
      return json({ success: true, status: "processing", interactionId, model: result?.model || MODELS.video });
    }
    const block = outputBlock(result, "video");
    if (!block?.data || block.data.length > 18_000_000) {
      return json({ success: false, error: "Completed video output is missing or exceeds the response limit." }, 502);
    }
    return json({ success: true, type: "video", status: "completed", model: result.model || MODELS.video, mimeType: block.mime_type || "video/mp4", data: block.data });
  }

  return json({
    success: true,
    service: "AI Creation Universe Media API",
    configured: {
      image: typeof env?.AI?.run === "function",
      video: Boolean(env?.GEMINI_API_KEY),
      voice: Boolean(env?.GEMINI_API_KEY)
    },
    supported: ["image", "video", "voice"],
    models: MODELS
  });
}
