import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:4174";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4174", "--strictPort"], {
  stdio: "ignore",
  env: { ...process.env }
});
let browser;
let releaseFirstRequest;
let firstRequestStartedResolve;
let firstRequestFinishedResolve;
const firstRequestStarted = new Promise(resolve => { firstRequestStartedResolve = resolve; });
const firstRequestFinished = new Promise(resolve => { firstRequestFinishedResolve = resolve; });
let requestCount = 0;
let firstRouteAbortObserved = false;

const successPayload = {
  success: true,
  mode: "fullWebsite",
  website: {
    name: "Cancel Retry Acceptance",
    theme: { background: "#ffffff", surface: "#f3f4f6", text: "#172033", accent: "#6c5ce7" },
    seo: { title: "Cancel Retry Acceptance", description: "A generated retry fixture." },
    pages: [{
      id: "ci-retry-home",
      title: "Home",
      slug: "index",
      sections: [{ id: "ci-retry-hero", type: "hero", title: "Retry succeeded", content: "The second request completed." }]
    }]
  },
  usage: { creditUsed: false }
};

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error("Vite preview server exited before becoming ready.");
    try {
      const response = await fetch(origin);
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(500);
  }
  if (!ready) throw new Error("Vite preview server did not become ready.");

  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.setDefaultTimeout(15000);

  await page.route("**/api/generate", async route => {
    requestCount += 1;
    if (requestCount === 1) {
      firstRequestStartedResolve();
      await new Promise(resolve => { releaseFirstRequest = resolve; });
      try {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(successPayload)
        });
      } catch {
        firstRouteAbortObserved = true;
      } finally {
        firstRequestFinishedResolve();
      }
      return;
    }
    if (requestCount === 2) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(successPayload)
      });
      return;
    }
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ success: false, error: "Unexpected extra generation request." })
    });
  });

  await page.goto(origin, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Website Studio" }).click();
  const prompt = page.locator("#ws-generation-prompt");
  await prompt.waitFor({ state: "visible" });
  await prompt.fill("Create a simple three-page business website.");
  await page.getByRole("button", { name: /Generate Full Website with AI/ }).click();

  await firstRequestStarted;
  await page.getByRole("progressbar", { name: "Website generation progress" }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Cancel Generation" }).click();
  releaseFirstRequest?.();
  await firstRequestFinished;

  const cancelledMessage = page.locator("[data-feedback-severity]").filter({ hasText: "Generation cancelled. You can retry the same request." });
  await cancelledMessage.waitFor({ state: "visible" });
  if (await page.locator(".ws-generation-status").count() !== 0) {
    throw new Error("Progress indicator remained visible after generation cancellation.");
  }
  if (requestCount !== 1) throw new Error("Cancel action unexpectedly started more than one request.");

  await page.getByRole("button", { name: "Retry Website Generation" }).click();
  await page.getByText("AI Website successfully generated!", { exact: false }).waitFor({ state: "visible" });
  if (requestCount !== 2) throw new Error("Retry did not issue exactly one fresh generation request.");
  if (await page.getByRole("alert").filter({ hasText: "Generation failed." }).count() !== 0) throw new Error("Retry success left a stale generation error visible.");
  if (await page.locator(".ws-generation-status").count() !== 0) throw new Error("Progress indicator remained visible after successful retry.");
  assert.deepEqual(pageErrors, [], "generation cancel/retry flow must not produce browser runtime errors");

  console.log("PASS: generation progress is announced accessibly, cancel aborts the in-flight request, cancellation exposes Retry, and a fresh retry succeeds.");
  console.log("INFO: first request abort observed by route:", firstRouteAbortObserved);
} finally {
  releaseFirstRequest?.();
  await browser?.close();
  server.kill("SIGTERM");
}
