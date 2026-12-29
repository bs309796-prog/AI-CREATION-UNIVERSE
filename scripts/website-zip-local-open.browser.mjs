import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import JSZip from "jszip";
import { chromium } from "playwright";
import { getWebsitePageFileName, getWebsitePageHref } from "../src/studio/website-routing.js";

const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "acu-website-zip-desktop-"));
let browser;
try {
  const pages = [
    {
      slug: "index",
      title: "ZIP Home",
      body: '<h1>ZIP Home page</h1><p id="home-content">Home page loaded from the extracted ZIP.</p><a id="about-link" href="' + getWebsitePageHref("about-us") + '">About us</a><img id="embedded-image" alt="Embedded test image" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="><button id="home-script" type="button">Run local script</button><p id="script-result">Waiting</p><script>document.getElementById("home-script").addEventListener("click",()=>{document.getElementById("script-result").textContent="Local script works";});</script>'
    },
    {
      slug: "about-us",
      title: "About ZIP",
      body: '<h1>About page</h1><p id="about-content">The second page loaded through a relative link.</p><a id="home-link" href="' + getWebsitePageHref("index") + '">Home</a>'
    }
  ];
  const zip = new JSZip();
  for (const page of pages) {
    zip.file(getWebsitePageFileName(page.slug),
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      page.title + '</title><style>body{font-family:Arial,sans-serif;color:rgb(18,52,86);padding:24px}</style></head><body>' +
      page.body + '</body></html>');
  }
  zip.file("sitemap.xml", "<urlset><url><loc>https://example.test/</loc></url></urlset>");
  zip.file("robots.txt", "User-agent: *\nAllow: /\n");
  zip.file("source/custom.html", "<!-- editable HTML source -->");
  zip.file("source/styles.css", "body{font-family:Arial,sans-serif}");
  zip.file("source/script.js", "/* editable JavaScript source */");
  zip.file("README.txt", "Extract the full ZIP, then open index.html.");

  const archive = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const extracted = await JSZip.loadAsync(archive);
  for (const [name, entry] of Object.entries(extracted.files)) {
    if (entry.dir) continue;
    const target = path.join(tempDir, name);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, await entry.async("nodebuffer"));
  }

  const indexPath = path.join(tempDir, "index.html");
  const aboutPath = path.join(tempDir, "about-us.html");
  await fs.access(indexPath);
  await fs.access(aboutPath);
  await fs.access(path.join(tempDir, "source", "custom.html"));
  await fs.access(path.join(tempDir, "source", "styles.css"));
  await fs.access(path.join(tempDir, "source", "script.js"));

  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(pathToFileURL(indexPath).href, { waitUntil: "load" });
  assert.equal(await page.getByRole("heading", { name: "ZIP Home page" }).count(), 1);
  assert.equal(await page.locator("body").evaluate(element => getComputedStyle(element).color), "rgb(18, 52, 86)");
  const image = page.locator("#embedded-image");
  await image.evaluate(element => element.decode());
  assert.equal(await image.evaluate(element => element.naturalWidth), 1);
  await page.locator("#home-script").click();
  assert.equal(await page.locator("#script-result").textContent(), "Local script works");

  await page.locator("#about-link").click();
  await page.waitForURL(url => url.pathname.endsWith("/about-us.html"));
  assert.equal(await page.getByRole("heading", { name: "About page" }).count(), 1);
  await page.locator("#home-link").click();
  await page.waitForURL(url => url.pathname.endsWith("/index.html"));
  assert.equal(await page.getByRole("heading", { name: "ZIP Home page" }).count(), 1);
  assert.deepEqual(errors, []);

  console.log("PASS: extracted multipage ZIP opens through file:// in desktop Chromium; relative page navigation, inline CSS, embedded image and JavaScript work.");
} finally {
  await browser?.close();
  await fs.rm(tempDir, { recursive: true, force: true });
}
