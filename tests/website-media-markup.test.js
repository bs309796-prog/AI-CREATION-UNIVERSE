import test from "node:test";
import assert from "node:assert/strict";
import { renderWebsiteMediaMarkup } from "../src/studio/website-media-markup.js";

test("video and audio markup uses validated HTTPS sources and user-controlled playback", () => {
  const html = renderWebsiteMediaMarkup({
    title: "Product demo",
    videoUrl: "https://cdn.example.test/demo.mp4",
    audioUrl: "https://cdn.example.test/guide.mp3",
    image: "https://cdn.example.test/poster.webp",
    videoCaption: "Watch the product demo",
    videoCaptionsUrl: "https://cdn.example.test/demo-en.vtt",
    videoCaptionsLanguage: "en-US",
    audioCaption: "Listen to the audio guide"
  });
  assert.match(html, /<video controls playsinline preload="none" referrerpolicy="no-referrer"/);
  assert.match(html, /<audio controls preload="none" referrerpolicy="no-referrer"/);
  assert.match(html, /src="https:\/\/cdn\.example\.test\/demo\.mp4"/);
  assert.match(html, /src="https:\/\/cdn\.example\.test\/guide\.mp3"/);
  assert.match(html, /poster="https:\/\/cdn\.example\.test\/poster\.webp"/);
  assert.match(html, /<track kind="captions" src="https:\/\/cdn\.example\.test\/demo-en\.vtt" srclang="en-US"/);
  assert.match(html, /<figcaption>Watch the product demo<\/figcaption>/);
  assert.match(html, /<figcaption>Listen to the audio guide<\/figcaption>/);
  assert.doesNotMatch(html, /\bautoplay\b/i);
  assert.match(html, /preload="none"/g);
  assert.equal((html.match(/referrerpolicy="no-referrer"/g) || []).length, 2);
});

test("video and audio markup escapes captions and rejects unsafe sources", () => {
  const html = renderWebsiteMediaMarkup({
    title: "Unsafe",
    videoUrl: "https://user:pass@cdn.example.test/demo.mp4",
    audioUrl: "javascript:alert(1)",
    videoCaption: "<script>alert(1)</script>",
    audioCaption: "<img src=x onerror=alert(1)>"
  });
  assert.equal(html, "");
  const safe = renderWebsiteMediaMarkup({
    videoUrl: "https://cdn.example.test/demo.mp4",
    videoCaption: "<script>alert(1)</script>"
  });
  assert.doesNotMatch(safe, /<script>/);
  assert.match(safe, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("video captions accept only secure WebVTT file URLs", () => {
  const valid = renderWebsiteMediaMarkup({
    videoUrl: "https://cdn.example.test/demo.mp4",
    videoCaptionsUrl: "https://cdn.example.test/captions.vtt"
  });
  assert.match(valid, /<track kind="captions"/);
  for (const url of ["http://cdn.example.test/captions.vtt", "https://cdn.example.test/captions.srt", "javascript:alert(1)"]) {
    assert.doesNotMatch(renderWebsiteMediaMarkup({
      videoUrl: "https://cdn.example.test/demo.mp4",
      videoCaptionsUrl: url
    }), /<track kind="captions"/);
  }
});

test("video and audio markup rejects HTTP, protocol-relative and malformed URLs", () => {
  for (const source of ["http://cdn.example.test/file.mp4", "//cdn.example.test/file.mp4", "javascript:alert(1)", "https://", "https://cdn.example.test/not-a-video.html"]) {
    assert.equal(renderWebsiteMediaMarkup({ videoUrl: source }), "");
    assert.equal(renderWebsiteMediaMarkup({ audioUrl: source }), "");
  }
});


test("editor video/audio previews also disable eager preload and referrer disclosure", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /<video controls playsInline preload="none" referrerPolicy="no-referrer"/);
  assert.match(source, /<audio controls preload="none" referrerPolicy="no-referrer"/);
  assert.doesNotMatch(source, /autoPlay=/);
});
