import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:4173";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  stdio: "ignore",
  env: { ...process.env }
});
let browser;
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
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    localStorage.setItem("acu-website-cloud-project-index", JSON.stringify([{
      projectId: "00000000-0000-4000-8000-000000000042",
      ownerKey: "A".repeat(43),
      projectName: "CI-only keyboard test",
      websiteName: "Temporary Test Site",
      updatedAt: new Date().toISOString()
    }]));
  });
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Website Studio" }).click();
  const toolbar = page.locator(".ws-studio-toolbar");
  await toolbar.waitFor({ state: "visible" });

  const start = toolbar.locator("button:not([disabled])").first();
  await start.focus();
  const visited = [];
  const regionFor = async () => page.evaluate(() => {
    const active = document.activeElement;
    if (!active) return null;
    if (active.closest(".ws-studio-toolbar")) return "toolbar";
    if (active.closest(".studio-page-row")) return "pages";
    if (active.closest(".studio-layers-tree")) return "layers";
    if (active.closest(".studio-preview-panel")) return "canvas";
    return null;
  });

  for (let index = 0; index < 240; index += 1) {
    await page.keyboard.press("Tab");
    const region = await regionFor();
    if (region && !visited.includes(region)) visited.push(region);
    if (visited.includes("pages") && visited.includes("layers") && visited.includes("canvas")) break;
  }

  const expected = ["pages", "layers", "canvas"];
  const positions = expected.map(region => visited.indexOf(region));
  if (positions.some(position => position < 0) || !(positions[0] < positions[1] && positions[1] < positions[2])) {
    throw new Error("Rendered keyboard traversal did not follow toolbar → pages → layers → live canvas. Observed: " + visited.join(" → "));
  }

  console.log("PASS: real Chromium Tab traversal reached Pages Manager, Layers and Live Preview in logical order.");
  console.log("Observed after toolbar: " + visited.join(" → "));

  const cloudProjects = page.getByRole("button", { name: /My Cloud Projects/ });
  await cloudProjects.click();
  const openDialog = page.getByRole("button", { name: "Verify Owner Key" });
  await openDialog.click();
  const dialog = page.getByRole("dialog", { name: "Verify Website Owner Key" });
  await dialog.waitFor({ state: "visible" });
  const keyInput = dialog.locator("#owner-key-reentry-input");
  await keyInput.fill("ci-only-placeholder-not-a-real-owner-key");
  if (await page.evaluate(() => document.activeElement?.id) !== "owner-key-reentry-input") {
    throw new Error("Owner Key dialog did not place initial focus in its input.");
  }

  await page.keyboard.press("Tab");
  if (!(await dialog.getByRole("button", { name: "Verify Owner Key" }).evaluate(element => element === document.activeElement))) {
    throw new Error("Tab did not move from Owner Key input to Verify button.");
  }
  await page.keyboard.press("Tab");
  if (!(await dialog.getByRole("button", { name: "Cancel" }).evaluate(element => element === document.activeElement))) {
    throw new Error("Tab did not move to Owner Key dialog Cancel button.");
  }
  await page.keyboard.press("Tab");
  if (await page.evaluate(() => document.activeElement?.id) !== "owner-key-reentry-input") {
    throw new Error("Tab escaped the end of the Owner Key dialog instead of wrapping to its first control.");
  }
  await page.keyboard.press("Shift+Tab");
  if (!(await dialog.getByRole("button", { name: "Cancel" }).evaluate(element => element === document.activeElement))) {
    throw new Error("Shift+Tab escaped the start of the Owner Key dialog instead of wrapping to its last control.");
  }
  await dialog.getByRole("button", { name: "Cancel" }).click();
  if (!(await openDialog.evaluate(element => element === document.activeElement))) {
    throw new Error("Closing Owner Key dialog did not restore focus to its invoking control.");
  }
  console.log("PASS: Owner Key dialog initial focus, Tab/Shift+Tab containment and return focus.");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /Add Page/ }).click();

  const deleteHome = page.getByRole("button", { name: "Delete page Home" });
  const nativeDialogPromise = page.waitForEvent("dialog").then(async dialog => {
    const type = dialog.type();
    await dialog.dismiss();
    return type;
  });
  await deleteHome.click();
  const nativeDialogType = await nativeDialogPromise;
  if (nativeDialogType !== "confirm") {
    throw new Error("Delete page did not open the expected native confirmation dialog.");
  }
  if (!(await deleteHome.evaluate(element => element === document.activeElement))) {
    throw new Error("Dismissing the native confirmation did not leave focus on its invoking Delete page control.");
  }
  console.log("PASS: native destructive-confirmation dismissal preserves focus on its invoking control.");
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
