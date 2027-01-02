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
  html: '<main class="acu-code-output"><h1>Generated Preview</h1><nav aria-label="Page navigation"><a id="contact-navigation" href="#contact">Contact</a><a id="external-documentation" href="https://example.test/docs" target="_blank" rel="noopener noreferrer">Documentation</a></nav><img id="hero-asset" alt="One pixel test asset" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="><button id="run-generated" type="button">Run generated JavaScript</button><p id="generated-result">Waiting</p><section id="contact"><h2>Contact</h2><form id="lead-form"><label for="lead-name">Your name</label><input id="lead-name" name="name" required><button type="submit">Send request</button></form><p id="form-status" role="status" aria-live="polite">Not submitted</p></section></main>',
  css: 'body{font-family:Arial,sans-serif;margin:2rem}.acu-code-output{color:#123456;font-weight:700}#run-generated{padding:0.75rem 1rem}#hero-asset{width:1px;height:1px}',
  js: 'const generatedButton=document.getElementById("run-generated");const generatedResult=document.getElementById("generated-result");generatedButton.addEventListener("click",()=>{generatedResult.textContent="Generated JavaScript executed";generatedResult.dataset.executed="true";});const contactNavigation=document.getElementById("contact-navigation");contactNavigation.addEventListener("click",event=>{event.preventDefault();const target=document.querySelector(contactNavigation.getAttribute("href"));if(target){target.scrollIntoView();document.body.dataset.activeSection=target.id;}});const leadForm=document.getElementById("lead-form");leadForm.addEventListener("submit",event=>{event.preventDefault();document.getElementById("form-status").textContent="Form handled locally";});',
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

for (const field of ["html", "css", "js", "react"]) {
  assert.equal(typeof customCode[field], "string");
  assert.ok(customCode[field].length > 0, field + " output is required");
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<iframe id="generated-preview" name="generated-preview" title="Generated code test preview" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>');

  const previewDocument = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'"><style>${customCode.css}</style></head><body>${customCode.html}<script>${customCode.js}</script></body></html>`;
  await page.locator("#generated-preview").evaluate((iframe, source) => { iframe.srcdoc = source; }, previewDocument);

  const generatedFrame = page.frame({ name: "generated-preview" });
  assert.ok(generatedFrame, "generated code must load in the sandboxed iframe");
  await generatedFrame.getByRole("heading", { name: "Generated Preview" }).waitFor({ state: "visible" });
  assert.equal(await generatedFrame.evaluate(() => location.origin), "null", "sandbox must retain an opaque origin");
  assert.equal(await generatedFrame.evaluate(() => {
    try { return parent.document.body ? "parent-accessible" : "parent-accessible"; }
    catch { return "blocked"; }
  }), "blocked", "generated code must not access the parent editor DOM");

  const heading = generatedFrame.getByRole("heading", { name: "Generated Preview" });
  const initialColor = await heading.evaluate(element => getComputedStyle(element).color);
  assert.equal(initialColor, "rgb(18, 52, 86)", "generated CSS must parse and apply inside the sandbox");

  const asset = generatedFrame.locator("#hero-asset");
  await asset.evaluate(element => element.decode());
  assert.equal(await asset.evaluate(element => element.naturalWidth), 1, "generated image assets must load");

  await generatedFrame.locator("#contact-navigation").click();
  assert.equal(await generatedFrame.evaluate(() => document.body.dataset.activeSection), "contact", "internal navigation must activate its in-document target");
  assert.equal(
    await generatedFrame.evaluate(() => document.querySelector("#contact h2")?.textContent),
    "Contact",
    "internal navigation target must remain in the generated document"
  );

  const externalLink = generatedFrame.locator("#external-documentation");
  assert.equal(await externalLink.getAttribute("href"), "https://example.test/docs");
  assert.equal(await externalLink.getAttribute("rel"), "noopener noreferrer");

  await generatedFrame.locator("#lead-name").fill("Preview visitor");
  await generatedFrame.locator("#lead-form").evaluate(form => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  assert.equal(await generatedFrame.locator("#form-status").textContent(), "Form handled locally", "generated form handler must run while CSP blocks native form navigation");

  await generatedFrame.getByRole("button", { name: "Run generated JavaScript" }).click();
  const result = generatedFrame.locator("#generated-result");
  await result.waitFor({ state: "visible" });
  assert.equal(await result.textContent(), "Generated JavaScript executed");
  assert.equal(await result.getAttribute("data-executed"), "true");
  assert.deepEqual(pageErrors, [], "generated JavaScript must execute without runtime errors");

  console.log("PASS: generated HTML, CSS, JavaScript, internal/external links, hash navigation, local form handling and image assets verified in an opaque-origin Chromium sandbox.");
} finally {
  await browser.close();
}
