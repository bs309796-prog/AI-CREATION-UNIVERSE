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
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
