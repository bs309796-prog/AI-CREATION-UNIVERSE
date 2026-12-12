import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { websiteStudioPerformanceBudgetPlugin } from "../scripts/website-studio-performance-budget.js";

function captureBuildLogs(run) {
  const info = console.info;
  const warn = console.warn;
  const output = { info: [], warn: [] };
  console.info = (...args) => output.info.push(args.join(" "));
  console.warn = (...args) => output.warn.push(args.join(" "));
  try { run(); } finally { console.info = info; console.warn = warn; }
  return output;
}

test("gzip budget plugin measures the initial static graph and separate lazy Studio chunk", () => {
  const bundle = {
    "index.js": { type: "chunk", isEntry: true, imports: ["vendor.js"], dynamicImports: ["studio.js"], code: "export const app = true;", modules: { "/repo/src/main.jsx": {} } },
    "vendor.js": { type: "chunk", isEntry: false, imports: [], code: "export const vendor = true;", modules: {} },
    "studio.js": { type: "chunk", isEntry: false, imports: [], code: "export const studio = true;", modules: { "/repo/src/WebsiteStudio.jsx": {} } },
    "style.css": { type: "asset", source: "body{}" }
  };
  const output = captureBuildLogs(() => websiteStudioPerformanceBudgetPlugin().generateBundle({}, bundle));
  const initialBytes = gzipSync(Buffer.from(bundle["index.js"].code)).byteLength + gzipSync(Buffer.from(bundle["vendor.js"].code)).byteLength;
  const studioBytes = gzipSync(Buffer.from(bundle["studio.js"].code)).byteLength;
  assert.ok(output.info.some(line => line.includes(`Initial static JavaScript: ${(initialBytes / 1024).toFixed(2)} KiB / 250 KiB`)));
  assert.ok(output.info.some(line => line.includes(`Website Studio lazy chunk(s): ${(studioBytes / 1024).toFixed(2)} KiB / 350 KiB`)));
  assert.equal(output.warn.length, 0);
});

test("gzip budget plugin warns when Website Studio is not emitted as a measurable chunk", () => {
  const bundle = { "index.js": { type: "chunk", isEntry: true, imports: [], code: "export {};", modules: {} } };
  const output = captureBuildLogs(() => websiteStudioPerformanceBudgetPlugin().generateBundle({}, bundle));
  assert.ok(output.warn.some(line => line.includes("WebsiteStudio.jsx was not found")));
});

test("gzip budget plugin remains advisory when measured bundles exceed targets", () => {
  const largeCode = randomBytes(400 * 1024).toString("base64");
  const bundle = {
    "index.js": { type: "chunk", isEntry: true, imports: [], code: largeCode, modules: {} },
    "studio.js": { type: "chunk", isEntry: false, imports: [], code: largeCode, modules: { "/repo/src/WebsiteStudio.jsx": {} } }
  };
  const output = captureBuildLogs(() => websiteStudioPerformanceBudgetPlugin().generateBundle({}, bundle));
  assert.ok(output.info.some(line => line.includes("OVER TARGET")));
  assert.ok(output.warn.some(line => line.includes("advisory targets are exceeded")));
});
