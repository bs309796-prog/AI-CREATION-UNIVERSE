import assert from "node:assert/strict";
import { chromium } from "playwright";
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

const request = new Request("https://example.test/api/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "Create a small interactive product landing page", mode: "fullCode" })
});
const generated = {
  html: '<main class="acu-code-output"><h1>Generated Preview</h1><button id="run-generated" type="button">Run generated JavaScript</button><p id="generated-result">Waiting</p></main>',
  css: 'body{font-family:Arial,sans-serif;margin:2rem}.acu-code-output{color:#123456;font-weight:700}#run-generated{padding:0.75rem 1rem}',
  js: 'const generatedButton=document.getElementById("run-generated");const generatedResult=document.getElementById("generated-result");generatedButton.addEventListener("click",()=>{generatedResult.textContent="Generated JavaScript executed";generatedResult.dataset.executed="true";});',
  react: "export default function App() { return <main>Generated React source</main>; }"
};
const originalFetch = globalThis.fetch;
let providerCalled = false;
globalThis.fetch = async (url, options) => {
  providerCalled = true;
  assert.match(String(url), /models\/gemini-test:generateContent$/);
  const payload = JSON.parse(options.body);
  assert.equal(payload.generationConfig.responseMimeType, "application/json");
  assert.equal(payload.generationConfig.maxOutputTokens, 16384);
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify(generated) }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
};

let customCode;
try {
  const response = await onRequestPost({
    request,
    env: { ACU_TEST_ALLOW_ANONYMOUS_GENERATION: "true", GEMINI_API_KEY: "test-only-key", GEMINI_MODEL: "gemini-test", DB: makeQuotaDb() }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.mode, "fullCode");
  assert.equal(providerCalled, true);
  customCode = data.customCode;
} finally {
  globalThis.fetch = originalFetch;
}

for (const field of ["html", "css", "js"]) {
  assert.equal(typeof customCode[field], "string");
  assert.ok(customCode[field].length > 0, field + " output is required");
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent(customCode.html, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ content: customCode.css });
  await page.addScriptTag({ content: customCode.js });

  const heading = page.getByRole("heading", { name: "Generated Preview" });
  await heading.waitFor({ state: "visible" });
  const initialColor = await heading.evaluate(element => getComputedStyle(element).color);
  assert.equal(initialColor, "rgb(18, 52, 86)", "generated CSS must parse and apply to the rendered HTML");

  await page.getByRole("button", { name: "Run generated JavaScript" }).click();
  const result = page.locator("#generated-result");
  await result.waitFor({ state: "visible" });
  assert.equal(await result.textContent(), "Generated JavaScript executed");
  assert.equal(await result.getAttribute("data-executed"), "true");
  assert.deepEqual(pageErrors, [], "generated JavaScript must execute without runtime errors");

  console.log("PASS: mocked fullCode response rendered in Chromium; HTML parsed, CSS applied, JavaScript event executed, and no page errors occurred.");
} finally {
  await browser.close();
}
