import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import JSZip from "jszip";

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
  const pageErrors = [], consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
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
  try { await toolbar.waitFor({ state: "visible" }); } catch (error) { console.error("Website Studio toolbar diagnostic:", JSON.stringify({ url: page.url(), title: await page.title(), body: (await page.locator("body").innerText()).slice(0, 5000), pageErrors, consoleErrors })); throw error; }

  // WS-MICRO-174: verify publish gate and loading UI using local-only intercepted Preview requests.
  const publishPage = await browser.newPage();
  publishPage.setDefaultTimeout(15000);
  await publishPage.addInitScript(() => {
    localStorage.setItem("acu-website-cloud-project-index", JSON.stringify([{
      projectId: "00000000-0000-4000-8000-000000000174",
      ownerKey: "B".repeat(43),
      projectName: "CI-only publish gate",
      websiteName: "Preview Publish Gate",
      updatedAt: new Date().toISOString()
    }]));
  });
  await publishPage.goto(origin, { waitUntil: "networkidle" });
  await publishPage.getByRole("button", { name: "Website Studio" }).click();
  await publishPage.locator(".ws-studio-toolbar").waitFor({ state: "visible" });
  const publishButton = publishPage.locator(".ws-studio-toolbar button").filter({ hasText: /Publish/ });
  if (await publishButton.isDisabled() || (await publishButton.innerText()).trim() !== "Publish / Update Website") {
    throw new Error("Publish / Update Website must be enabled with its idle label before a publish attempt.");
  }

  await publishPage.getByRole("button", { name: /SEO Settings/ }).click();
  await publishPage.locator("#ws-site-seo-title").fill("");
  await publishPage.locator("#ws-site-seo-description").fill("");
  const publishApiCalls = [];
  publishPage.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (["/api/cloud-project", "/api/publish-shared-website", "/api/publish-website"].includes(path)) {
      publishApiCalls.push({ path, method: request.method() });
    }
  });
  await publishButton.click();
  const blockedFeedback = publishPage.locator('[data-feedback-severity="error"]');
  await blockedFeedback.waitFor({ state: "visible" });
  const blockedMessage = await blockedFeedback.innerText();
  if (!/Publishing blocked: fix \d+ error\(s\) in the pre-publish report first\./.test(blockedMessage)) {
    throw new Error("Blocking pre-publish errors did not produce the expected accessible publish-blocked message: " + blockedMessage);
  }
  if (publishApiCalls.length !== 0) {
    throw new Error("Pre-publish errors must stop before Cloud Save or publish API requests: " + JSON.stringify(publishApiCalls));
  }
  if (await publishButton.isDisabled() || (await publishButton.innerText()).trim() !== "Publish / Update Website") {
    throw new Error("A blocked publish attempt must restore the idle publish button state.");
  }
  const publishQualityPanel = publishPage.locator(".studio-panel").filter({ has: publishPage.getByRole("heading", { name: "Pre-publish Quality Check" }) });
  if (!(await publishQualityPanel.innerText()).includes("ERROR")) {
    throw new Error("Blocked publish must display the pre-publish report with its blocking errors.");
  }
  console.log("PASS: Preview publish gate blocks SEO errors before any cloud-save or publish API request and restores the idle button state.");

  // Warnings are review guidance, not blockers. Hold the mocked publish request
  // to verify the loading label/disabled state without touching any live API.
  await publishPage.locator("#ws-site-seo-title").fill("Preview Publish Gate");
  await publishPage.locator("#ws-site-seo-description").fill("Short SEO description for gate test.");
  let releaseMockPublish;
  const mockPublishGate = new Promise(resolve => { releaseMockPublish = resolve; });
  let resolveMockPublishStarted;
  const mockPublishStarted = new Promise(resolve => { resolveMockPublishStarted = resolve; });
  await publishPage.route("**/api/cloud-project", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, project: { projectId: "00000000-0000-4000-8000-000000000174" } })
    });
  });
  await publishPage.route("**/api/publish-shared-website", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ enabled: false, ready: false })
    });
  });
  await publishPage.route("**/api/publish-website", async route => {
    resolveMockPublishStarted();
    await mockPublishGate;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        url: "https://preview-only.example.pages.dev",
        message: "Preview-only mocked publish succeeded."
      })
    });
  });
  await publishButton.click();
  await mockPublishStarted;
  if (!await publishButton.isDisabled() || (await publishButton.innerText()).trim() !== "Publishing...") {
    releaseMockPublish();
    throw new Error("Publish button must show Publishing... and be disabled while the mocked Preview request is pending.");
  }
  if (!(await publishQualityPanel.innerText()).includes("WARNING")) {
    releaseMockPublish();
    throw new Error("Warning-only pre-publish findings must remain visible while publishing proceeds.");
  }
  releaseMockPublish();
  await publishPage.getByText("Preview-only mocked publish succeeded.", { exact: true }).waitFor({ state: "visible" });
  if (await publishButton.isDisabled() || (await publishButton.innerText()).trim() !== "Publish / Update Website") {
    throw new Error("Publish button must return to its idle state after the mocked Preview response.");
  }
  const previousPublishedUrl = "https://preview-only.example.pages.dev";
  const previousPublishedLink = publishPage.getByRole("link", { name: previousPublishedUrl, exact: true });
  await previousPublishedLink.waitFor({ state: "visible" });

  // A later failed update must leave the last known-good published URL intact.
  await publishPage.unroute("**/api/publish-website");
  await publishPage.route("**/api/publish-website", async route => {
    await route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ success: false, error: "Mock deployment failed before promotion." })
    });
  });
  await publishButton.click();
  const failedPublishFeedback = publishPage.locator('[data-feedback-severity="error"]');
  await failedPublishFeedback.waitFor({ state: "visible" });
  if (!(await failedPublishFeedback.innerText()).includes("Mock deployment failed before promotion.")) {
    throw new Error("A failed update must expose its failure, not a success message.");
  }
  if (await previousPublishedLink.getAttribute("href") !== previousPublishedUrl) {
    throw new Error("A failed update must preserve the previous published URL.");
  }
  if (await publishButton.isDisabled() || (await publishButton.innerText()).trim() !== "Publish / Update Website") {
    throw new Error("Publish button must return to its idle state after a failed Preview update.");
  }
  await publishPage.close();
  console.log("PASS: warning-only report permits mocked Preview publish; loading/completion states are accurate, and a failed update preserves the previous published URL without reporting success.");

  // Responsive canvas acceptance at desktop, tablet and mobile viewport widths.
  await page.getByRole("button", { name: "Rendered Website" }).click();
  for (const viewport of [
    { width: 1280, height: 900, device: "desktop", minimum: 760 },
    { width: 768, height: 900, device: "tablet", minimum: 400 },
    { width: 390, height: 844, device: "mobile", minimum: 250 }
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.getByRole("button", { name: viewport.device, exact: true }).click();
    const frame = page.getByTitle("Rendered website preview");
    await frame.waitFor({ state: "visible" });
    const geometry = await frame.evaluate(element => ({
      width: element.getBoundingClientRect().width,
      panelWidth: element.closest(".studio-preview-panel").getBoundingClientRect().width,
      workspaceRight: document.querySelector(".website-studio-workspace").getBoundingClientRect().right
    }));
    if (geometry.width < viewport.minimum || geometry.width > geometry.panelWidth + 1 ||
        geometry.workspaceRight > viewport.width + 1) {
      throw new Error("Responsive " + viewport.device + " canvas did not fit its viewport: " + JSON.stringify({ viewport, geometry }));
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  console.log("PASS: rendered canvas desktop/tablet/mobile device presets fit their available preview panel and viewport.");


  // Rendered Pages Manager acceptance: exercise the actual UI, not source-text assertions.
  const pageRows = page.locator(".studio-page-row");
  const initialPageCount = await pageRows.count();
  if (initialPageCount < 1) throw new Error("Pages Manager did not render its required starting page.");
  const addPageButton = page.getByRole("button", { name: /Add Page/ });
  await addPageButton.click();
  if (await pageRows.count() !== initialPageCount + 1) throw new Error("Add Page did not create exactly one page.");
  const createdRow = pageRows.nth(initialPageCount);
  const createdTitleButton = createdRow.locator("button").first();
  const createdTitle = (await createdTitleButton.innerText()).trim().split("\n")[0];
  const renameButton = createdRow.getByRole("button", { name: new RegExp("^Rename page ") });
  page.once("dialog", dialog => dialog.accept("CI Renamed Page"));
  await renameButton.click();
  await createdRow.locator("button").first().waitFor({ state: "visible" });
  if (!(await pageRows.nth(initialPageCount).innerText()).includes("CI Renamed Page")) {
    throw new Error("Rename Page did not update the page title.");
  }
  const renamedRow = page.locator(".studio-page-row").filter({ has: page.locator('button[aria-label="Rename page CI Renamed Page"]') });
  await renamedRow.getByRole("button", { name: "Duplicate page CI Renamed Page" }).click();
  if (await pageRows.count() !== initialPageCount + 2) throw new Error("Duplicate Page did not create exactly one additional page.");
  const duplicateRow = pageRows.nth(initialPageCount + 1);
  if (!(await duplicateRow.innerText()).includes("CI Renamed Page Copy")) {
    throw new Error("Duplicate Page did not expose the expected independent copy title.");
  }
  await renamedRow.getByRole("button", { name: "Move page CI Renamed Page up" }).click();
  const firstAfterMove = (await pageRows.first().innerText()).trim();
  if (!firstAfterMove.includes("CI Renamed Page")) throw new Error("Move page up did not reorder the selected page to the first position.");
  if (!firstAfterMove.includes("/")) throw new Error("Reordering failed to preserve the first page's reserved Home route display.");
  await renamedRow.getByRole("button", { name: "Move page CI Renamed Page down" }).click();
  const restoredFirst = (await pageRows.first().innerText()).trim();
  if (restoredFirst.includes("CI Renamed Page")) throw new Error("Move page down did not restore the original page order.");
  page.once("dialog", dialog => dialog.accept());
  const duplicateDeleteRow = page.locator(".studio-page-row").filter({ has: page.locator('button[aria-label="Delete page CI Renamed Page Copy"]') });
  await duplicateDeleteRow.getByRole("button", { name: "Delete page CI Renamed Page Copy" }).click();
  if (await pageRows.count() !== initialPageCount + 1) throw new Error("Delete Page did not remove the confirmed duplicate.");
  if (createdTitle && !(await pageRows.nth(initialPageCount).innerText()).includes("CI Renamed Page")) {
    throw new Error("The renamed page was unexpectedly lost during duplicate deletion.");
  }
  page.once("dialog", dialog => dialog.accept());
  await renamedRow.getByRole("button", { name: "Delete page CI Renamed Page" }).click();
  if (await pageRows.count() !== initialPageCount) {
    throw new Error("Pages Manager browser test did not restore its original page fixture.");
  }
  console.log("PASS: rendered Pages Manager add, rename, duplicate, delete-confirmation and keyboard reorder flows; original fixture restored.");

  // Long duplicate page names must produce distinct bounded route-safe slugs.
  const slugFixtureCount = await pageRows.count();
  const longPageTitle = "A".repeat(100);
  await addPageButton.click();
  const longRowA = pageRows.nth(slugFixtureCount);
  page.once("dialog", dialog => dialog.accept(longPageTitle));
  await longRowA.getByRole("button", { name: /^Rename page / }).click();
  const slugA = (await longRowA.locator("small").innerText()).trim().replace(/^\/+/, "");
  if (slugA.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugA)) {
    throw new Error("Long page title produced a non-portable or overlong slug: " + slugA);
  }
  await addPageButton.click();
  const longRowB = pageRows.nth(slugFixtureCount + 1);
  page.once("dialog", dialog => dialog.accept(longPageTitle));
  await longRowB.getByRole("button", { name: /^Rename page / }).click();
  const slugB = (await longRowB.locator("small").innerText()).trim().replace(/^\/+/, "");
  if (slugB === slugA || slugB.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugB)) {
    throw new Error("Duplicate long page title did not receive a distinct bounded route-safe slug: " + JSON.stringify({ slugA, slugB }));
  }
  page.once("dialog", dialog => dialog.accept());
  await longRowB.getByRole("button", { name: /^Delete page / }).click();
  page.once("dialog", dialog => dialog.accept());
  await pageRows.nth(slugFixtureCount).getByRole("button", { name: /^Delete page / }).click();
  if (await pageRows.count() !== slugFixtureCount) {
    throw new Error("Long-slug browser test did not restore the original page fixture.");
  }
  console.log("PASS: long duplicate page titles produce unique, <=64-character route-safe slugs and restore the original fixture.");

  // Exercise parent-editor preview navigation and verify exported HTML links resolve inside the ZIP.
  const navigationFixtureCount = await pageRows.count();
  await addPageButton.click();
  const aboutRow = pageRows.nth(navigationFixtureCount);
  page.once("dialog", dialog => dialog.accept("About Us"));
  await aboutRow.getByRole("button", { name: /^Rename page / }).click();
  await addPageButton.click();
  const contactRow = pageRows.nth(navigationFixtureCount + 1);
  page.once("dialog", dialog => dialog.accept("Contact Us"));
  await contactRow.getByRole("button", { name: /^Rename page / }).click();
  const previewPanel = page.locator(".studio-preview-panel");
  await previewPanel.getByRole("button", { name: "Rendered Website", exact: true }).click();
  const renderedFrame = page.frameLocator('iframe[title="Rendered website preview"]');
  await renderedFrame.getByRole("link", { name: "About Us", exact: true }).click();
  await page.waitForFunction(() => {
    const row = Array.from(document.querySelectorAll(".studio-page-row"))
      .find(element => element.innerText.includes("About Us"));
    return Boolean(row?.querySelector('button[aria-current="page"]'));
  });
  await renderedFrame.getByRole("link", { name: "Contact Us", exact: true }).click();
  await page.waitForFunction(() => {
    const row = Array.from(document.querySelectorAll(".studio-page-row"))
      .find(element => element.innerText.includes("Contact Us"));
    return Boolean(row?.querySelector('button[aria-current="page"]'));
  });

  const zipDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Website ZIP", exact: true }).click();
  const zipDownload = await zipDownloadPromise;
  const zipStream = await zipDownload.createReadStream();
  if (!zipStream) throw new Error("Export Website ZIP did not expose a readable download stream.");
  const zipChunks = [];
  for await (const chunk of zipStream) zipChunks.push(chunk);
  const exportedZip = await JSZip.loadAsync(Buffer.concat(zipChunks));
  const expectedPageFiles = ["index.html", "about-us.html", "contact-us.html"];
  for (const fileName of [...expectedPageFiles, "sitemap.xml"]) {
    if (!exportedZip.file(fileName)) throw new Error("Exported ZIP is missing generated route file: " + fileName);
  }
  const expectedPageSlugs = ["index", "about-us", "contact-us"];
  const allNavigationTargets = [];
  for (const fileName of expectedPageFiles) {
    const html = await exportedZip.file(fileName).async("string");
    const targets = Array.from(html.matchAll(/<a\\b[^>]*data-acu-offline-page="([^"]+)"[^>]*href="#acu-page-([^"]+)"/g))
      .map(match => ({ attributeSlug: match[1], hashSlug: match[2] }));
    for (const target of targets) {
      if (target.attributeSlug !== target.hashSlug || !expectedPageSlugs.includes(target.hashSlug)) {
        throw new Error(fileName + " contains an invalid same-document offline navigation target: " + JSON.stringify(target));
      }
      allNavigationTargets.push(target);
    }
    if (!html.includes('id="acu-offline-pages"')) {
      throw new Error(fileName + " is missing the embedded offline page content needed for same-document navigation.");
    }
  }
  // The active page need not link to itself; validate the union of navigation links
  // across all exported pages instead of requiring every target in every file.
  for (const slug of expectedPageSlugs) {
    if (!allNavigationTargets.some(target => target.hashSlug === slug)) {
      throw new Error("Exported website navigation is missing expected offline page target " + slug);
    }
  }
  const sitemap = await exportedZip.file("sitemap.xml").async("string");
  for (const path of ["/", "/about-us.html", "/contact-us.html"]) {
    if (!sitemap.includes(path)) throw new Error("Generated sitemap is missing page route " + path);
  }
  const qualityPanel = page.locator(".studio-panel").filter({ has: page.getByRole("heading", { name: "Pre-publish Quality Check" }) });
  await qualityPanel.getByRole("button", { name: "Close", exact: true }).click();
  page.once("dialog", dialog => dialog.accept());
  await contactRow.getByRole("button", { name: /^Delete page / }).click();
  page.once("dialog", dialog => dialog.accept());
  await pageRows.nth(navigationFixtureCount).getByRole("button", { name: /^Delete page / }).click();
  if (await pageRows.count() !== navigationFixtureCount) {
    throw new Error("Navigation/export browser test did not restore the original page fixture.");
  }
  console.log("PASS: preview internal navigation selects each page; exported ZIP nav links resolve to HTML files and sitemap routes.");

  // WS-MICRO-072: verify the Layers tree, Section Manager and rendered preview share selection state.
  const layerSectionButtons = page.getByRole("button", { name: /^Select .* section .* on / });
  if (await layerSectionButtons.count() < 1) throw new Error("Layers & Structure did not render a selectable section.");
  const firstLayerButton = layerSectionButtons.first();
  const firstLayerLabel = await firstLayerButton.getAttribute("aria-label");
  const firstLayerTitle = firstLayerLabel.match(/^Select .* section (.*) on /)?.[1];
  await firstLayerButton.click();
  if (await firstLayerButton.getAttribute("aria-pressed") !== "true") {
    throw new Error("Selecting a section in Layers did not update its pressed/selected state.");
  }
  if (await page.locator(".studio-section-name[aria-pressed='true']").count() !== 1) {
    throw new Error("Layers selection did not synchronize to exactly one Section Manager selection.");
  }
  if (firstLayerTitle && (await page.locator("#ws-section-title").inputValue()) !== firstLayerTitle) {
    throw new Error("Layers selection did not load the matching section into the editor controls.");
  }
  await page.getByRole("button", { name: "Visual Editor", exact: true }).click();
  const previewSection = page.locator("#studio-preview-main > section").first();
  await previewSection.click();
  const previewLabel = await previewSection.getAttribute("aria-label");
  const previewTitle = previewLabel.match(/^Select (.*) section in Preview$/)?.[1];
  const selectedLayerAfterPreview = page.locator(".studio-layers-tree button[aria-pressed='true']");
  if (await selectedLayerAfterPreview.count() !== 1) {
    throw new Error("Preview selection did not synchronize to exactly one selected Layers item.");
  }
  if (previewTitle && !(await selectedLayerAfterPreview.getAttribute("aria-label")).includes(previewTitle)) {
    throw new Error("Preview selection and Layers selected section refer to different sections.");
  }
  if (await page.locator(".studio-section-name[aria-pressed='true']").count() !== 1) {
    throw new Error("Preview selection did not synchronize to the Section Manager.");
  }
  console.log("PASS: Layers and rendered Preview selection synchronize with Section Manager and selected-section editor controls.");

  // WS-MICRO-073: multi-select alignment and exact precision editing.
  const alignmentButtons = page.locator(".studio-section-name");
  if (await alignmentButtons.count() < 2) throw new Error("Multi-select alignment requires at least two sections on the active page.");
  const alignmentOriginals = [];
  for (let index = 0; index < 2; index += 1) {
    await alignmentButtons.nth(index).click();
    alignmentOriginals.push(await page.locator("#ws-section-text-align").inputValue());
  }
  await alignmentButtons.nth(0).click();
  await alignmentButtons.nth(1).click({ modifiers: ["Control"] });
  if (await page.locator(".studio-section-name[aria-pressed='true']").count() !== 2) {
    throw new Error("Ctrl-click did not retain exactly two selected sections.");
  }
  const alignLeft = page.getByRole("button", { name: "Align left", exact: true });
  if (await alignLeft.isDisabled()) throw new Error("Align left remained disabled with two sections selected.");
  await alignLeft.click();
  for (let index = 0; index < 2; index += 1) {
    await alignmentButtons.nth(index).click();
    if (await page.locator("#ws-section-text-align").inputValue() !== "left") {
      throw new Error("Multi-select Align left did not update section " + index + ".");
    }
    await page.locator("#ws-section-text-align").selectOption(alignmentOriginals[index]);
  }
  const spacingRange = page.locator("#ws-section-padding-y");
  const exactSpacing = page.getByRole("spinbutton", { name: "Exact vertical spacing in pixels" });
  const originalSpacing = await exactSpacing.inputValue();
  await exactSpacing.fill("93");
  await exactSpacing.press("Tab");
  if (await spacingRange.inputValue() !== "93") {
    throw new Error("Exact vertical spacing did not commit 93px to the linked range control.");
  }
  await exactSpacing.fill(originalSpacing);
  await exactSpacing.press("Tab");
  if (await spacingRange.inputValue() !== originalSpacing) {
    throw new Error("Exact vertical spacing did not restore its original value after acceptance test.");
  }
  console.log("PASS: Ctrl-click multi-select, multi-section alignment, and exact bounded spacing commit/restore.");

  // Exercise real Section Manager create, edit, duplicate, reorder and confirmed-delete flows.
  const sectionRows = page.locator(".studio-section-row");
  const initialSectionCount = await sectionRows.count();
  await page.locator("#ws-add-section-type").selectOption("cta");
  if (await sectionRows.count() !== initialSectionCount + 1) {
    throw new Error("Section Manager Add did not create exactly one section.");
  }
  const originalSectionRow = sectionRows.nth(initialSectionCount);
  await page.locator("#ws-section-title").fill("CI Section Original");
  await page.locator("#ws-section-content").fill("Section edit acceptance content.");
  if (!(await originalSectionRow.innerText()).includes("CI Section Original")) {
    throw new Error("Section Manager edit did not update the selected section title.");
  }
  await originalSectionRow.getByRole("button", { name: "Duplicate section" }).click();
  if (await sectionRows.count() !== initialSectionCount + 2) {
    throw new Error("Section Manager Duplicate did not create exactly one section.");
  }
  await page.locator("#ws-section-title").fill("CI Section Copy");
  const copyRow = page.locator(".studio-section-row").filter({
    has: page.locator('button[aria-label="Select cta section CI Section Copy"]')
  });
  const originalRow = page.locator(".studio-section-row").filter({
    has: page.locator('button[aria-label="Select cta section CI Section Original"]')
  });
  await copyRow.getByRole("button", { name: "Move cta section up" }).click();
  let sectionOrder = await sectionRows.locator(".studio-section-name").allInnerTexts();
  if (!sectionOrder[initialSectionCount].includes("CI Section Copy") ||
      !sectionOrder[initialSectionCount + 1].includes("CI Section Original")) {
    throw new Error("Section Manager Move Up did not reorder the duplicated section.");
  }
  await copyRow.getByRole("button", { name: "Move cta section down" }).click();
  sectionOrder = await sectionRows.locator(".studio-section-name").allInnerTexts();
  if (!sectionOrder[initialSectionCount].includes("CI Section Original") ||
      !sectionOrder[initialSectionCount + 1].includes("CI Section Copy")) {
    throw new Error("Section Manager Move Down did not restore the original section order.");
  }
  if (await copyRow.locator(".studio-section-name").getAttribute("aria-pressed") !== "true" ||
      await originalRow.locator(".studio-section-name").getAttribute("aria-pressed") !== "false") {
    throw new Error("Reordering changed which duplicated section identity is selected.");
  }
  await copyRow.locator(".studio-section-name").click();
  await page.locator("#ws-section-content").fill("Copy identity remains independent after reorder.");
  await originalRow.locator(".studio-section-name").click();
  if (await page.locator("#ws-section-title").inputValue() !== "CI Section Original" ||
      await page.locator("#ws-section-content").inputValue() !== "Section edit acceptance content.") {
    throw new Error("Editing the duplicated section changed the original section's identity or content.");
  }
  await copyRow.locator(".studio-section-name").click();
  if (await page.locator("#ws-section-title").inputValue() !== "CI Section Copy" ||
      await page.locator("#ws-section-content").inputValue() !== "Copy identity remains independent after reorder.") {
    throw new Error("Duplicated section identity/content did not remain stable after reorder.");
  }
  page.once("dialog", dialog => dialog.accept());
  await copyRow.getByRole("button", { name: "Delete cta section" }).click();
  if (await sectionRows.count() !== initialSectionCount + 1) {
    throw new Error("Section Manager confirmed Delete did not remove the duplicated section.");
  }
  page.once("dialog", dialog => dialog.accept());
  await originalRow.getByRole("button", { name: "Delete cta section" }).click();
  if (await sectionRows.count() !== initialSectionCount) {
    throw new Error("Section Manager browser test did not restore its original section fixture.");
  }
  console.log("PASS: rendered Section Manager add, edit, duplicate, move up/down and confirmed-delete flows; original fixture restored.");

  // Native HTML5 drag-and-drop is not asserted here because Chromium's synthetic
  // pointer drag does not reliably dispatch the application's drop event in CI.
  // Section reorder up/down and page keyboard reorder are covered above; keep
  // native drag/drop as an explicitly unverified runtime acceptance item.
  console.log("PASS: Section Manager keyboard-accessible move up/down flows; native drag/drop remains runtime-unverified.");



  const toolbarAudit = await toolbar.evaluate(element => {
    const referencesResolve = (control, attribute) => (control.getAttribute(attribute) || "")
      .split(/\s+/).filter(Boolean).every(id => {
        const target = document.getElementById(id);
        return Boolean(target && target.textContent.trim());
      });
    const controls = Array.from(element.querySelectorAll("button")).filter(button => button.getClientRects().length > 0);
    return {
      role: element.getAttribute("role"),
      label: element.getAttribute("aria-label"),
      controls: controls.map(button => ({
        name: button.getAttribute("aria-label") || button.innerText.trim() || button.getAttribute("title") ||
          (button.getAttribute("aria-labelledby") || "").split(/\s+/).map(id => document.getElementById(id)?.textContent || "").join(" ").trim(),
        describedByValid: referencesResolve(button, "aria-describedby"),
        labelledByValid: referencesResolve(button, "aria-labelledby"),
        pressed: button.getAttribute("aria-pressed"),
        expanded: button.getAttribute("aria-expanded"),
        disabled: button.disabled
      }))
    };
  });
  if (toolbarAudit.role !== "group" || toolbarAudit.label !== "Website Studio editing toolbar") {
    throw new Error("Website Studio toolbar does not expose its named group role.");
  }
  const unnamedToolbarControls = toolbarAudit.controls.filter(control =>
    !control.name || !control.describedByValid || !control.labelledByValid ||
    (control.pressed !== null && !["true", "false"].includes(control.pressed)) ||
    (control.expanded !== null && !["true", "false"].includes(control.expanded))
  );
  if (unnamedToolbarControls.length) {
    throw new Error("Toolbar contains controls with missing names, broken ARIA references or invalid states: " + JSON.stringify(unnamedToolbarControls));
  }
  const accessibilitySession = await page.context().newCDPSession(page);
  const accessibilityTree = await accessibilitySession.send("Accessibility.getFullAXTree");
  const toolbarAX = accessibilityTree.nodes.find(node =>
    node.role?.value === "group" && node.name?.value === "Website Studio editing toolbar"
  );
  if (!toolbarAX) throw new Error("Chromium accessibility tree omitted the named Website Studio toolbar group.");
  const toolbarButtonsAX = accessibilityTree.nodes.filter(node =>
    node.parentId === toolbarAX.nodeId && node.role?.value === "button"
  );
  const unnamedAXButtons = toolbarButtonsAX.filter(node => !node.name?.value?.trim());
  if (!toolbarButtonsAX.length || unnamedAXButtons.length) {
    throw new Error("Chromium accessibility tree found missing toolbar button names: " + JSON.stringify(unnamedAXButtons));
  }
  const interactiveAXRoles = new Set(["button", "link", "checkbox", "radio", "switch", "tab", "textbox", "combobox", "listbox", "menuitem", "slider", "spinbutton", "searchbox"]);
  const exposedInteractiveAX = accessibilityTree.nodes.filter(node =>
    !node.ignored && interactiveAXRoles.has(node.role?.value)
  );
  const unnamedInteractiveAX = exposedInteractiveAX.filter(node => !node.name?.value?.trim());
  const interactiveRoleCounts = Object.fromEntries(
    [...interactiveAXRoles].map(role => [role, exposedInteractiveAX.filter(node => node.role?.value === role).length])
      .filter(([, count]) => count > 0)
  );
  if (!exposedInteractiveAX.length || unnamedInteractiveAX.length) {
    throw new Error("Chromium accessibility tree found exposed interactive controls without accessible names: " +
      JSON.stringify({ unnamedInteractiveAX, interactiveRoleCounts }));
  }
  console.log("PASS: Chromium accessibility tree exposes " + exposedInteractiveAX.length +
    " named interactive controls across roles: " + JSON.stringify(interactiveRoleCounts));
  const mediaAX = toolbarButtonsAX.find(node => node.name?.value.includes("Media Library"));
  const mediaExpandedAX = mediaAX?.properties?.find(property => property.name === "expanded")?.value?.value;
  if (mediaExpandedAX !== false) {
    throw new Error("Chromium accessibility tree did not expose the initial collapsed Media Library state.");
  }
  const desktopScreenReaderAudit = await page.evaluate(() => {
    const workspace = document.querySelector(".website-studio-workspace");
    if (!workspace) throw new Error("Website Studio workspace is missing.");
    const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
    const accessibleName = element => {
      const labelledBy = (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean)
        .map(id => document.getElementById(id)?.textContent?.trim() || "").filter(Boolean).join(" ");
      const explicit = element.getAttribute("aria-label")?.trim();
      const labels = element.labels ? Array.from(element.labels).map(label => label.textContent.trim()).filter(Boolean).join(" ") : "";
      const wrappingLabel = element.closest("label")?.textContent?.trim() || "";
      const text = element.innerText?.trim() || element.textContent?.trim() || "";
      const title = element.getAttribute("title")?.trim() || "";
      return labelledBy || explicit || labels || wrappingLabel || text || title;
    };
    const controls = Array.from(workspace.querySelectorAll("button, input:not([type='hidden']), select, textarea, [role='button'], [role='checkbox'], [role='tab'], [role='switch']"))
      .filter(visible)
      .map(element => ({
        tag: element.tagName.toLowerCase(),
        role: element.getAttribute("role") || (element.tagName === "BUTTON" ? "button" : element.tagName.toLowerCase()),
        name: accessibleName(element),
        id: element.id || null,
        describedBy: (element.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean),
        labelledBy: (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean)
      }));
    const unnamed = controls.filter(control => !control.name);
    const brokenReferences = controls.filter(control =>
      [...control.describedBy, ...control.labelledBy].some(id => !document.getElementById(id))
    );
    const duplicateIds = Array.from(workspace.querySelectorAll("[id]"))
      .map(element => element.id)
      .filter((id, index, all) => all.indexOf(id) !== index);
    const controlledElements = Array.from(workspace.querySelectorAll("[aria-controls], [aria-owns]"))
      .filter(visible)
      .map(element => ({
        role: element.getAttribute("role") || element.tagName.toLowerCase(),
        name: accessibleName(element),
        controls: (element.getAttribute("aria-controls") || "").split(/\s+/).filter(Boolean),
        owns: (element.getAttribute("aria-owns") || "").split(/\s+/).filter(Boolean)
      }));
    const brokenControlReferences = controlledElements.filter(control =>
      [...control.controls, ...control.owns].some(id => !document.getElementById(id))
    );
    const titledFrames = Array.from(workspace.querySelectorAll("iframe")).filter(visible)
      .map(frame => ({ title: frame.getAttribute("title") || "", hasTitle: Boolean(frame.getAttribute("title")?.trim()) }));
    const namedGroups = Array.from(workspace.querySelectorAll('[role="group"], [role="region"], nav, main, aside'))
      .filter(visible)
      .map(element => ({
        role: element.getAttribute("role") || element.tagName.toLowerCase(),
        name: element.getAttribute("aria-label") ||
          (element.getAttribute("aria-labelledby") || "").split(/\s+/).map(id => document.getElementById(id)?.textContent || "").join(" ").trim() ||
          element.getAttribute("title") || ""
      }));
    const unnamedRegions = namedGroups.filter(group => group.role === "region" && !group.name.trim());
    return { controlCount: controls.length, unnamed, brokenReferences, duplicateIds,
      controlledElements, brokenControlReferences, titledFrames, namedGroups, unnamedRegions };
  });
  if (!desktopScreenReaderAudit.controlCount || desktopScreenReaderAudit.unnamed.length ||
      desktopScreenReaderAudit.brokenReferences.length || desktopScreenReaderAudit.duplicateIds.length ||
      desktopScreenReaderAudit.brokenControlReferences.length || desktopScreenReaderAudit.unnamedRegions.length ||
      desktopScreenReaderAudit.titledFrames.some(frame => !frame.hasTitle)) {
    throw new Error("Representative desktop screen-reader semantic audit failed: " + JSON.stringify(desktopScreenReaderAudit));
  }
  console.log("PASS: representative desktop screen-reader semantics — " +
    desktopScreenReaderAudit.controlCount + " visible controls have accessible names; ARIA references resolve; visible frames have titles.");

  await accessibilitySession.detach();

  const mediaToggle = toolbar.getByRole("button", { name: /Media Library/ });
  if (await mediaToggle.getAttribute("aria-expanded") !== "false") throw new Error("Media Library initial expanded state is not exposed.");
  await mediaToggle.focus();
  await page.keyboard.press("Enter");
  if (await mediaToggle.getAttribute("aria-expanded") !== "true") throw new Error("Media Library expanded state was not announced after opening.");
  await page.keyboard.press("Enter");
  if (await mediaToggle.getAttribute("aria-expanded") !== "false") throw new Error("Media Library collapsed state was not announced after closing.");
  await toolbar.locator("button:enabled").first().focus();
  const contrastAudit = await page.evaluate(() => {
    const parse = value => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (!match) return null;
      const parts = match[1].split(",").map(part => Number.parseFloat(part.trim()));
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    };
    const composite = (front, back) => ({
      r: front.r * front.a + back.r * (1 - front.a),
      g: front.g * front.a + back.g * (1 - front.a),
      b: front.b * front.a + back.b * (1 - front.a),
      a: 1
    });
    const luminance = color => {
      const channel = value => {
        const normalized = value / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
    };
    const ratio = (a, b) => {
      const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (values[0] + 0.05) / (values[1] + 0.05);
    };
    const effectiveBackgrounds = element => {
      const layers = [];
      let current = element;
      while (current) {
        const style = getComputedStyle(current);
        const color = parse(style.backgroundColor);
        const imageColors = Array.from(style.backgroundImage.matchAll(/rgba?\([^)]+\)/g))
          .map(match => parse(match[0])).filter(Boolean);
        layers.push({ color, imageColors });
        current = current.parentElement;
      }
      let backgrounds = [parse("rgb(255, 255, 255)")];
      for (let index = layers.length - 1; index >= 0; index -= 1) {
        const layer = layers[index];
        if (layer.color && layer.color.a > 0) {
          backgrounds = backgrounds.map(background => composite(layer.color, background));
        }
        if (layer.imageColors.length) {
          backgrounds = layer.imageColors.flatMap(front =>
            backgrounds.map(background => composite(front, background))
          );
        }
      }
      return backgrounds;
    };
    const workspace = document.querySelector(".website-studio-workspace");
    const controls = Array.from(workspace.querySelectorAll("button:enabled, input:not([type='hidden']), select, textarea"))
      .filter(element => element.checkVisibility());
    const failures = [];
    for (const element of controls) {
      const text = parse(getComputedStyle(element).color);
      const backgrounds = effectiveBackgrounds(element);
      const minimumContrast = text && backgrounds.length ? Math.min(...backgrounds.map(background => ratio(text, background))) : 21;
      if (minimumContrast < 4.5) {
        failures.push({ control: element.getAttribute("aria-label") || element.innerText?.trim() || element.id || element.tagName, contrast: Number(minimumContrast.toFixed(2)) });
      }
    }
    const focusButton = workspace.querySelector(".ws-studio-toolbar button:enabled");
    const focusStyle = getComputedStyle(focusButton);
    const outline = parse(focusStyle.outlineColor);
    const darkSurface = parse("rgb(8, 20, 38)");
    const shadowMatch = focusStyle.boxShadow.match(/rgba?\([^)]+\)/);
    const shadow = shadowMatch ? parse(shadowMatch[0]) : null;
    const white = parse("rgb(255, 255, 255)");
    const shadowOnWhite = shadow ? composite(shadow, white) : null;
    const statusText = parse("rgb(31, 41, 55)");
    const statusBackgrounds = [
      parse("rgb(254, 226, 226)"),
      parse("rgb(254, 243, 199)"),
      parse("rgb(220, 252, 231)"),
      parse("rgb(238, 242, 255)")
    ];
    return {
      controlFailures: failures,
      focusOutlineOnDark: outline ? Number(ratio(outline, darkSurface).toFixed(2)) : 0,
      focusShadowOnWhite: shadowOnWhite ? Number(ratio(shadowOnWhite, white).toFixed(2)) : 0,
      statusTextMinimum: Math.min(...statusBackgrounds.map(background => ratio(statusText, background))),
      statusSurfaceMinimum: Math.min(...statusBackgrounds.map(background => ratio(background, darkSurface)))
    };
  });
  if (contrastAudit.controlFailures.length ||
      contrastAudit.focusOutlineOnDark < 3 ||
      contrastAudit.focusShadowOnWhite < 3 ||
      contrastAudit.statusTextMinimum < 4.5 ||
      contrastAudit.statusSurfaceMinimum < 3) {
    throw new Error("Website Studio contrast audit failed: " + JSON.stringify(contrastAudit));
  }
  console.log("PASS: visible control text meets 4.5:1; focus outline/shadow provide at least 3:1 on dark/light surfaces.");

  console.log("PASS: toolbar group, accessible button names, ARIA references and expanded states.");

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

  const quickDetails = page.locator("details").filter({ hasText: "New here? Quick start guide" });
  const quickSummary = quickDetails.locator("summary");
  await quickSummary.focus();
  await page.keyboard.press("Enter");
  if (!(await quickDetails.evaluate(element => element.open))) throw new Error("Quick Start disclosure did not open from the keyboard.");
  await page.keyboard.press("Tab");
  if (!(await page.evaluate(() => document.activeElement?.textContent?.trim()) || "").startsWith("Tool guide:")) {
    throw new Error("Tab from Quick Start disclosure did not continue to the next Tool Guide summary.");
  }
  await page.keyboard.press("Shift+Tab");
  if (!(await quickSummary.evaluate(element => element === document.activeElement))) {
    throw new Error("Shift+Tab did not return to the Quick Start summary.");
  }
  await page.keyboard.press("Space");
  if (await quickDetails.evaluate(element => element.open)) throw new Error("Space did not close the Quick Start disclosure.");

  const toolDetails = page.locator("details").filter({ hasText: "Tool guide: what each Website Studio control does" });
  const toolSummary = toolDetails.locator("summary");
  const toolbarHelp = page.locator("#ws-toolbar-help");
  const hasToolbarHelpReference = () => page.evaluate(() =>
    Array.from(document.querySelectorAll("[aria-describedby]")).some(element =>
      (element.getAttribute("aria-describedby") || "").split(/\s+/).includes("ws-toolbar-help")
    )
  );
  if (await toolDetails.evaluate(element => element.open) ||
      await toolbarHelp.isVisible() ||
      await hasToolbarHelpReference()) {
    const debugState = await toolDetails.evaluate(element => ({ open: element.open, summary: element.querySelector("summary")?.textContent, helpVisible: document.getElementById("ws-toolbar-help")?.checkVisibility(), describedByRefs: Array.from(document.querySelectorAll("[aria-describedby]")).filter(node => (node.getAttribute("aria-describedby") || "").split(/\s+/).includes("ws-toolbar-help")).length }));
    throw new Error("Collapsed Tool Guide content is visible or referenced as a description: " + JSON.stringify(debugState));
  }
  const diagnosticsDetails = page.locator("details").nth(2);
  const diagnosticsSummary = diagnosticsDetails.locator("summary");
  await toolSummary.focus();
  await page.keyboard.press("Enter");
  if (!(await toolDetails.evaluate(element => element.open)) ||
      !(await toolbarHelp.isVisible())) {
    throw new Error("Tool Guide content did not become visible when its disclosure opened.");
  }
  await page.keyboard.press("Tab");
  if (!(await diagnosticsSummary.evaluate(element => element === document.activeElement))) {
    throw new Error("Tab from Tool Guide did not advance to the Diagnostics disclosure.");
  }
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  if (!(await diagnosticsDetails.getByRole("button", { name: "Copy privacy-safe diagnostics" }).evaluate(element => element === document.activeElement))) {
    throw new Error("Tab did not enter the open Diagnostics disclosure at its first button.");
  }
  await page.keyboard.press("Shift+Tab");
  if (!(await diagnosticsSummary.evaluate(element => element === document.activeElement))) {
    throw new Error("Shift+Tab from the first Diagnostics control did not return to its summary.");
  }
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  if (await diagnosticsDetails.evaluate(element => element.contains(document.activeElement))) {
    throw new Error("Tab remained trapped inside the Diagnostics disclosure.");
  }
  await toolSummary.focus();
  await page.keyboard.press("Space");
  const closedToolGuideState = await toolDetails.evaluate(element => ({
    open: element.open,
    summary: element.querySelector("summary")?.textContent,
    helpVisible: document.getElementById("ws-toolbar-help")?.checkVisibility(),
    helpDisplay: document.getElementById("ws-toolbar-help") ? getComputedStyle(document.getElementById("ws-toolbar-help")).display : "missing",
    helpRects: document.getElementById("ws-toolbar-help")?.getClientRects().length,
    describedByRefs: Array.from(document.querySelectorAll("[aria-describedby]")).filter(node =>
      (node.getAttribute("aria-describedby") || "").split(/\s+/).includes("ws-toolbar-help")
    ).length
  }));
  if (closedToolGuideState.open || closedToolGuideState.helpVisible ||
      await hasToolbarHelpReference()) {
    throw new Error("Collapsed Tool Guide content remained visible or was referenced by aria-describedby: " + JSON.stringify(closedToolGuideState));
  }
  console.log("PASS: native disclosures open/close and keyboard focus enters and exits without trapping.");
  console.log("PASS: collapsed Tool Guide content is hidden and never referenced as a visible description.");

  const formControlAudit = await page.evaluate(() => {
    const controls = Array.from(document.querySelectorAll(
      ".website-studio-workspace input:not([type='hidden']), .website-studio-workspace select, .website-studio-workspace textarea"
    )).filter(element =>
      !element.hidden && element.type !== "file" && element.tabIndex >= 0 &&
      !element.closest('[aria-hidden="true"]') && element.checkVisibility()
    );
    return controls.map(element => {
      const labelledBy = (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
      const describedBy = (element.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      const labelledByText = labelledBy.map(id => document.getElementById(id)?.textContent || "").join(" ").trim();
      const descriptionsValid = describedBy.every(id => {
        const target = document.getElementById(id);
        return Boolean(target && target.textContent.trim());
      });
      const name = element.getAttribute("aria-label") ||
        Array.from(element.labels || []).map(label => label.textContent.trim()).join(" ") ||
        labelledByText;
      return {
        tag: element.tagName.toLowerCase(),
        id: element.id,
        name: name.trim(),
        required: Boolean(element.required),
        ariaRequired: element.getAttribute("aria-required"),
        invalid: element.getAttribute("aria-invalid"),
        describedByValid: descriptionsValid
      };
    });
  });
  const unnamedFormControls = formControlAudit.filter(control => !control.name);
  const brokenFormDescriptions = formControlAudit.filter(control => !control.describedByValid);
  const invalidWithoutHelp = formControlAudit.filter(control =>
    control.invalid === "true" && !control.describedByValid
  );
  if (unnamedFormControls.length || brokenFormDescriptions.length || invalidWithoutHelp.length) {
    throw new Error("Visible form controls have missing names or invalid instruction/error references: " +
      JSON.stringify({ unnamedFormControls, brokenFormDescriptions, invalidWithoutHelp }));
  }
  console.log("PASS: " + formControlAudit.length + " visible form controls expose accessible names, valid instructions and required/invalid state metadata.");

  const codeToggle = page.getByRole("button", { name: /Advanced Code Editor/ });
  await codeToggle.click();
  const htmlEditor = page.locator("#ws-custom-html");
  await htmlEditor.focus();
  await page.keyboard.press("Shift+Tab");
  if (!(await codeToggle.evaluate(element => element === document.activeElement))) {
    throw new Error("Shift+Tab from Custom HTML did not leave the code editor at its invoking toggle.");
  }
  await htmlEditor.focus();
  for (const nextId of ["ws-custom-css", "ws-custom-js", "ws-custom-react"]) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.id) !== nextId) {
      throw new Error("Code editor Tab order did not advance to " + nextId + ".");
    }
  }
  await page.keyboard.press("Tab");
  if (["ws-custom-html", "ws-custom-css", "ws-custom-js", "ws-custom-react"].includes(await page.evaluate(() => document.activeElement?.id))) {
    throw new Error("Tab remained trapped within the Code Editor textareas.");
  }

  const nativeSelect = page.locator("select:visible").first();
  if (await nativeSelect.count()) {
    await nativeSelect.focus();
    await page.keyboard.press("Tab");
    if (await nativeSelect.evaluate(element => element === document.activeElement)) {
      throw new Error("Tab remained trapped on a native select/menu control.");
    }
  }
  console.log("PASS: Code Editor textareas and native select controls allow keyboard exit without trapping.");

  const cloudProjects = page.getByRole("button", { name: /My Cloud Projects/ });
  await cloudProjects.click();
  const openDialog = page.getByRole("button", { name: "Verify Owner Key" });
  await openDialog.click();
  const dialog = page.getByRole("dialog", { name: "Verify Website Owner Key" });
  await dialog.waitFor({ state: "visible" });
  const keyInput = dialog.locator("#owner-key-reentry-input");
  const ownerKeyValidation = await keyInput.evaluate(element => ({
    required: element.required,
    valid: element.checkValidity(),
    validationMessage: element.validationMessage,
    reportValidity: element.reportValidity(),
    describedBy: element.getAttribute("aria-describedby"),
    instructions: document.getElementById("owner-key-reentry-instructions")?.textContent?.trim() || ""
  }));
  if (!ownerKeyValidation.required || ownerKeyValidation.valid ||
      !ownerKeyValidation.validationMessage || ownerKeyValidation.reportValidity !== false ||
      ownerKeyValidation.describedBy !== "owner-key-reentry-instructions" ||
      !ownerKeyValidation.instructions.includes("original private Owner Key")) {
    throw new Error("Owner Key required/error/instruction accessibility contract failed: " + JSON.stringify(ownerKeyValidation));
  }
  console.log("PASS: required Owner Key field exposes linked instructions and native validation error.");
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

  const pageButtons = page.locator(".studio-page-row > button:first-child");
  await pageButtons.nth(0).focus();
  await page.keyboard.press("Enter");
  if (await pageButtons.nth(0).getAttribute("aria-current") !== "page") {
    throw new Error("Enter did not activate the first Pages Manager page.");
  }
  await pageButtons.nth(1).focus();
  await page.keyboard.press("Enter");
  if (await pageButtons.nth(1).getAttribute("aria-current") !== "page") {
    throw new Error("Enter did not activate the second Pages Manager page.");
  }
  await pageButtons.nth(0).focus();
  await page.keyboard.press("Enter");

  const sectionButtons = page.locator(".studio-layers-tree button[aria-keyshortcuts]");
  const firstSection = sectionButtons.nth(0);
  const secondSection = sectionButtons.nth(1);
  await firstSection.focus();
  await page.keyboard.press("Enter");
  if (await firstSection.getAttribute("aria-pressed") !== "true") {
    throw new Error("Enter did not select the focused section or expose aria-pressed=true.");
  }
  await secondSection.focus();
  await page.keyboard.press("Control+Space");
  if (await secondSection.getAttribute("aria-pressed") !== "true" ||
      await firstSection.getAttribute("aria-pressed") !== "true") {
    throw new Error("Ctrl+Space did not add a second section while preserving the first selection.");
  }
  const selectedStatus = page.locator(".studio-multi-select-toolbar small[aria-live='polite']");
  if (!(await selectedStatus.textContent()).includes("2 sections selected")) {
    throw new Error("Multi-section selection count was not announced accurately.");
  }
  console.log("PASS: Pages Manager Enter selection, page aria-current, section Enter selection, Ctrl+Space multi-select and live count.");

  await firstSection.click();
  if (await firstSection.getAttribute("aria-pressed") !== "true" ||
      await secondSection.getAttribute("aria-pressed") !== "false") {
    throw new Error("Plain section click did not reduce selection to the invoking section.");
  }
  await secondSection.click({ modifiers: ["Control"] });
  if (await firstSection.getAttribute("aria-pressed") !== "true" ||
      await secondSection.getAttribute("aria-pressed") !== "true" ||
      !(await selectedStatus.textContent()).includes("2 sections selected")) {
    throw new Error("Ctrl+click did not add the second section or announce the updated selection count.");
  }
  await secondSection.click({ modifiers: ["Control"] });
  if (await firstSection.getAttribute("aria-pressed") !== "true" ||
      await secondSection.getAttribute("aria-pressed") !== "false" ||
      !(await selectedStatus.textContent()).includes("1 sections selected")) {
    throw new Error("Ctrl+click did not toggle the second section off or announce the reduced count.");
  }
  await secondSection.focus();
  await page.keyboard.press("Control+Space");
  if (await secondSection.getAttribute("aria-pressed") !== "true" ||
      !(await selectedStatus.textContent()).includes("2 sections selected")) {
    throw new Error("Ctrl+Space did not add the focused section and announce the multi-select count.");
  }
  await page.keyboard.press("Control+Space");
  if (await secondSection.getAttribute("aria-pressed") !== "false" ||
      !(await selectedStatus.textContent()).includes("1 sections selected")) {
    throw new Error("Ctrl+Space did not toggle the focused section off and announce the count.");
  }
  console.log("PASS: Ctrl+click and Ctrl+Space add/remove sections with accurate aria-live selection counts.");

  const assertReorderAnnouncement = async expected => {
    await page.waitForFunction(value => {
      const region = document.querySelector("[data-feedback-severity]");
      return region && region.textContent.trim() === value;
    }, expected);
    const regions = page.locator("[data-feedback-severity]");
    if (await regions.count() !== 1 ||
        await regions.getAttribute("role") !== "status" ||
        await regions.getAttribute("aria-live") !== "polite" ||
        await regions.getAttribute("aria-atomic") !== "true") {
      throw new Error("Reorder feedback must use exactly one polite, atomic status region.");
    }
    const liveContrast = await regions.evaluate(element => {
      const parse = value => {
        const match = value.match(/rgba?\(([^)]+)\)/);
        if (!match) return null;
        const values = match[1].split(",").map(part => Number.parseFloat(part.trim()));
        return { r: values[0], g: values[1], b: values[2], a: values.length > 3 ? values[3] : 1 };
      };
      const luminance = color => {
        const channel = value => {
          const normalized = value / 255;
          return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
      };
      const ratio = (a, b) => {
        const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (values[0] + 0.05) / (values[1] + 0.05);
      };
      const style = getComputedStyle(element);
      const foreground = parse(style.color);
      const background = parse(style.backgroundColor);
      return { text: style.color, surface: style.backgroundColor, textContrast: ratio(foreground, background), surfaceContrast: ratio(background, parse("rgb(8, 20, 38)")) };
    });
    if (liveContrast.textContrast < 4.5 || liveContrast.surfaceContrast < 3) {
      throw new Error("Live status text/surface contrast failed: " + JSON.stringify(liveContrast));
    }
  };

  const pageOrderBefore = await pageButtons.allTextContents();
  await page.locator('.studio-page-row button[aria-label="Move page Home down"]').focus();
  await page.keyboard.press("Enter");
  await assertReorderAnnouncement("Home moved to position 2 of 2.");
  const pageOrderAfterDown = await pageButtons.allTextContents();
  if (pageOrderAfterDown[0]?.includes("Home") || !pageOrderAfterDown[1]?.includes("Home")) {
    throw new Error("Keyboard Move page down did not reorder Home after the second page.");
  }
  await page.locator('.studio-page-row button[aria-label="Move page Home up"]').focus();
  await page.keyboard.press("Enter");
  await assertReorderAnnouncement("Home moved to position 1 of 2.");
  const pageOrderRestored = await pageButtons.allTextContents();
  if (!pageOrderRestored[0]?.includes("Home") || pageOrderBefore.length !== pageOrderRestored.length) {
    throw new Error("Keyboard Move page up did not restore the original page order.");
  }

  const reorderSectionNames = page.locator(".studio-section-row .studio-section-name");
  const sectionOrderBefore = await reorderSectionNames.allTextContents();
  await page.locator('.studio-section-row button[aria-label="Move hero section down"]').focus();
  await page.keyboard.press("Enter");
  await assertReorderAnnouncement("Create Something Amazing moved to position 2 of 4.");
  const sectionOrderAfterDown = await reorderSectionNames.allTextContents();
  if (sectionOrderAfterDown[0] !== sectionOrderBefore[1] || sectionOrderAfterDown[1] !== sectionOrderBefore[0]) {
    throw new Error("Keyboard Move section down did not reorder the first two sections. Before: " + JSON.stringify(sectionOrderBefore.slice(0, 2)) + "; after: " + JSON.stringify(sectionOrderAfterDown.slice(0, 2)));
  }
  await page.locator('.studio-section-row button[aria-label="Move hero section up"]').focus();
  await page.keyboard.press("Enter");
  await assertReorderAnnouncement("Create Something Amazing moved to position 1 of 4.");
  const sectionOrderRestored = await reorderSectionNames.allTextContents();
  if (JSON.stringify(sectionOrderRestored) !== JSON.stringify(sectionOrderBefore)) {
    throw new Error("Keyboard Move section up did not restore the original section order.");
  }
  console.log("PASS: page and section reorder announcements are exact, polite, atomic and single-instance.");
  console.log("PASS: keyboard Move page up/down and Move section up/down controls reorder and restore the lists.");

  await page.setViewportSize({ width: 320, height: 800 });
  const mobilePageDown = page.locator('.studio-page-row button[aria-label="Move page Home down"]');
  const mobilePageUp = page.locator('.studio-page-row button[aria-label="Move page Home up"]');
  const mobileSectionDown = page.locator('.studio-section-row button[aria-label="Move hero section down"]');
  const mobileSectionUp = page.locator('.studio-section-row button[aria-label="Move hero section up"]');
  for (const control of [mobilePageDown, mobilePageUp, mobileSectionDown, mobileSectionUp]) {
    const box = await control.boundingBox();
    if (!box || box.width < 44 || box.height < 44) {
      throw new Error("Mobile reorder alternative is missing or below 44x44px: " + await control.getAttribute("aria-label") + " " + JSON.stringify(box));
    }
  }
  await mobilePageDown.click();
  await assertReorderAnnouncement("Home moved to position 2 of 2.");
  await mobilePageUp.click();
  await assertReorderAnnouncement("Home moved to position 1 of 2.");
  await mobileSectionDown.click();
  await assertReorderAnnouncement("Create Something Amazing moved to position 2 of 4.");
  await mobileSectionUp.click();
  await assertReorderAnnouncement("Create Something Amazing moved to position 1 of 4.");
  console.log("PASS: 320px mobile page/section reorder alternatives are visible, at least 44x44px, and pointer-operable without dragging.");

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

  await codeToggle.click();
  await diagnosticsSummary.focus();
  await page.keyboard.press("Space");
  for (const width of [640, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.evaluate(() => {
      const workspace = document.querySelector(".website-studio-workspace");
      const toolbar = document.querySelector(".ws-studio-toolbar");
      const outOfBounds = Array.from(toolbar?.querySelectorAll("button") || []).filter(button => {
        const rect = button.getBoundingClientRect();
        return rect.left < -1 || rect.right > window.innerWidth + 1;
      }).map(button => button.getAttribute("aria-label") || button.innerText.trim());
      return {
        viewport: window.innerWidth,
        documentOverflow: document.documentElement.scrollWidth - window.innerWidth,
        bodyOverflow: document.body.scrollWidth - window.innerWidth,
        workspaceOverflow: workspace ? workspace.scrollWidth - workspace.clientWidth : 0,
        toolbarOverflow: toolbar ? toolbar.scrollWidth - toolbar.clientWidth : 0,
        outOfBounds,
        widestElements: Array.from(document.querySelectorAll("body *")).map(element => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            tag: element.tagName.toLowerCase(),
            className: typeof element.className === "string" ? element.className.slice(0, 100) : "",
            text: (element.innerText || "").trim().slice(0, 70),
            left: Number(rect.left.toFixed(1)),
            right: Number(rect.right.toFixed(1)),
            width: Number(rect.width.toFixed(1)),
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            display: style.display,
            minWidth: style.minWidth,
            flex: style.flex
          };
        }).filter(item => item.right > window.innerWidth + 1 || item.width > window.innerWidth + 1 || item.scrollWidth > item.clientWidth + 1)
          .sort((a, b) => Math.max(b.right - window.innerWidth, b.scrollWidth - b.clientWidth) - Math.max(a.right - window.innerWidth, a.scrollWidth - a.clientWidth))
          .slice(0, 20)
      };
    });
    if (layout.documentOverflow > 1 || layout.bodyOverflow > 1 ||
        layout.workspaceOverflow > 1 || layout.toolbarOverflow > 1 || layout.outOfBounds.length) {
      throw new Error("Website Studio zoom/reflow overflow at " + width + "px: " + JSON.stringify(layout));
    }
  }
  console.log("PASS: Website Studio reflows at 200%-equivalent 640px and narrow 320px without horizontal overflow.");
  const touchAudit = await page.evaluate(() => {
    const controls = Array.from(document.querySelectorAll(
      ".website-studio-workspace .ws-studio-toolbar button, .website-studio-workspace .studio-page-row button, .website-studio-workspace .studio-layers-tree button, .website-studio-workspace .studio-section-row button, .website-studio-workspace .studio-multi-select-toolbar button"
    )).filter(element => element.checkVisibility());
    return controls.map(element => {
      const rect = element.getBoundingClientRect();
      return {
        name: element.getAttribute("aria-label") || element.innerText.trim(),
        width: Number(rect.width.toFixed(1)),
        height: Number(rect.height.toFixed(1))
      };
    });
  });
  const undersizedTouchTargets = touchAudit.filter(control => control.width < 44 || control.height < 44);
  if (undersizedTouchTargets.length) {
    throw new Error("Touch targets below 44x44 CSS pixels: " + JSON.stringify(undersizedTouchTargets));
  }
  console.log("PASS: " + touchAudit.length + " visible Website Studio buttons meet the 44x44px touch-target minimum at 320px viewport.");

  const touchContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1
  });
  try {
    const touchPage = await touchContext.newPage();
    touchPage.setDefaultTimeout(15000);
    await touchPage.addInitScript(() => {
      localStorage.setItem("acu-website-cloud-project-index", JSON.stringify([{
        projectId: "00000000-0000-4000-8000-000000000042",
        ownerKey: "A".repeat(43),
        projectName: "CI-only touch test",
        websiteName: "Temporary Test Site",
        updatedAt: new Date().toISOString()
      }]));
    });
    await touchPage.goto(origin, { waitUntil: "networkidle" });
    await touchPage.getByRole("button", { name: "Website Studio" }).evaluate(element => element.click());
    const preview = touchPage.locator(".studio-preview-panel");
    await preview.waitFor({ state: "visible" });
    const mobileDevice = preview.getByRole("button", { name: "mobile", exact: true });
    await mobileDevice.tap();
    if (await mobileDevice.getAttribute("aria-pressed") !== "true") {
      throw new Error("Touch activation did not switch the visual preview to mobile device mode.");
    }
    const visualMode = preview.getByRole("button", { name: "Visual Editor", exact: true });
    const renderedMode = preview.getByRole("button", { name: "Rendered Website", exact: true });
    if (await visualMode.getAttribute("aria-pressed") !== "true") {
      throw new Error("Visual Editor was not the initial selected preview panel.");
    }
    const visualCanvas = preview.locator("#studio-preview-main");
    await visualCanvas.waitFor({ state: "visible" });
    const heroPreview = preview.getByRole("region", { name: "Select Create Something Amazing section in Preview" });
    await heroPreview.tap();
    const heroLayer = touchPage.locator(".studio-layers-tree button[aria-pressed='true']").filter({ hasText: "Create Something Amazing" });
    if (await heroLayer.count() !== 1) {
      throw new Error("Touching the visual canvas section did not select the matching layer for editing.");
    }
    await renderedMode.tap();
    if (await renderedMode.getAttribute("aria-pressed") !== "true") {
      throw new Error("Touch activation did not switch to Rendered Website preview.");
    }
    const renderedFrame = preview.getByTitle("Rendered website preview");
    await renderedFrame.waitFor({ state: "visible" });
    const renderedWidth = await renderedFrame.evaluate(element => element.getBoundingClientRect().width);
    if (renderedWidth > 390 || renderedWidth < 1) {
      throw new Error("Rendered mobile preview is not constrained to the mobile viewport: " + renderedWidth);
    }
    await visualMode.tap();
    if (await visualMode.getAttribute("aria-pressed") !== "true" ||
        !(await visualCanvas.isVisible())) {
      throw new Error("Touch activation did not return from Rendered Website to the Visual Editor canvas.");
    }
    console.log("PASS: 390px touch panel switching, mobile device mode, visual canvas section selection and rendered-preview return.");
  } finally {
    await touchContext.close();
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Visual Editor", exact: true }).click();
  // Linked reusable-component acceptance across two pages.
  const linkedTestSectionNames = page.locator(".studio-section-name");
  const originalSectionCount = await linkedTestSectionNames.count();
  if (originalSectionCount < 1) throw new Error("Reusable-component test needs an initial section.");
  const originalSectionLabel = (await linkedTestSectionNames.first().innerText()).trim();
  await linkedTestSectionNames.first().click();
  await page.locator("#ws-reusable-component-name").fill("CI Shared Component");
  await page.getByRole("button", { name: "Save Selected Section as Component" }).click();
  const insertLinked = page.getByRole("button", { name: "Insert Linked", exact: true });
  await insertLinked.waitFor({ state: "visible" });
  await insertLinked.click();
  const firstLinkedLabel = (await linkedTestSectionNames.last().innerText()).trim();
  if (!firstLinkedLabel.includes(originalSectionLabel.split(": ").slice(1).join(": "))) {
    throw new Error("First linked reusable instance did not inherit the library section content.");
  }
  await insertLinked.click();
  await page.getByRole("button", { name: /Add Page/ }).click();
  const linkedPageRows = page.locator(".studio-page-row");
  await page.waitForFunction(() => document.querySelectorAll(".studio-page-row").length >= 2);
  await page.getByRole("button", { name: "Insert Linked", exact: true }).click();
  await page.locator("#ws-section-title").fill("CI Linked Update Propagated");
  const secondPageLinked = page.locator(".studio-section-name").filter({ hasText: "CI Linked Update Propagated" });
  if (await secondPageLinked.count() !== 1) {
    throw new Error("Editing the linked instance on the second page did not update its visible title.");
  }
  await linkedPageRows.first().locator(".studio-page-name, button").first().click();
  const firstPageLinked = page.locator(".studio-section-name").filter({ hasText: "CI Linked Update Propagated" });
  if (await firstPageLinked.count() !== 2) {
    throw new Error("Editing one linked instance did not propagate to both linked instances on the first page.");
  }
  await firstPageLinked.first().click();
  const linkedStatus = page.getByRole("status").filter({ hasText: "Linked to: CI Shared Component" });
  if (await linkedStatus.count() !== 1) {
    throw new Error("Linked component status was not exposed for the selected instance.");
  }
  // Remove only the temporary page and library entry; content on the first page remains available for the later step-075 safety test.
  const temporaryPageRow = linkedPageRows.nth(1);
  const deleteTemporaryPage = temporaryPageRow.getByRole("button", { name: /^Delete page / });
  page.once("dialog", dialog => dialog.accept());
  await deleteTemporaryPage.click();
  await page.getByRole("button", { name: "Delete reusable component CI Shared Component" }).click();
  const temporaryLinkedSections = page.locator(".studio-section-row").filter({ hasText: "CI Linked Update Propagated" });
  while (await temporaryLinkedSections.count()) {
    page.once("dialog", dialog => dialog.accept());
    await temporaryLinkedSections.first().getByRole("button", { name: /^Delete .* section$/ }).click();
  }
  console.log("PASS: linked reusable-component edits propagate across two pages and expose linked status; temporary page, library entry and sections cleaned up.");

  // WS-MICRO-075: unlink one instance and delete its library entry without losing any section content.
  const step75SectionNames = page.locator(".studio-section-row .studio-section-name");
  const step75OriginalCount = await step75SectionNames.count();
  if (step75OriginalCount < 1) throw new Error("Unlink/delete preservation test needs an existing section.");
  const step75OriginalTitle = (await step75SectionNames.first().innerText()).trim();
  await step75SectionNames.first().click();
  await page.locator("#ws-reusable-component-name").fill("CI Step 075 Component");
  await page.getByRole("button", { name: "Save Selected Section as Component" }).click();
  const step75InsertLinked = page.getByRole("button", { name: "Insert Linked", exact: true });
  await step75InsertLinked.click();
  await step75InsertLinked.click();
  const step75Instances = page.locator(".studio-section-row .studio-section-name");
  await step75Instances.nth(step75OriginalCount).click();
  if (await page.getByRole("button", { name: "Unlink This Section" }).count() !== 1) {
    throw new Error("First linked instance did not expose its unlink action.");
  }
  await page.getByRole("button", { name: "Unlink This Section" }).click();
  await page.locator("#ws-section-title").fill("CI Unlinked Preserved");
  if (await page.getByRole("button", { name: "Unlink This Section" }).count() !== 0) {
    throw new Error("Unlinked instance still exposes a linked-component action.");
  }
  await step75Instances.last().click();
  if (await page.getByRole("button", { name: "Unlink This Section" }).count() !== 1) {
    throw new Error("Unlinking one instance unexpectedly detached the other linked instance.");
  }
  await page.locator("#ws-section-title").fill("CI Linked Preserved Before Delete");
  const step75UnlinkedName = page.locator(".studio-section-row .studio-section-name").filter({ hasText: "CI Unlinked Preserved" });
  const step75LinkedName = page.locator(".studio-section-row .studio-section-name").filter({ hasText: "CI Linked Preserved Before Delete" });
  if (await step75UnlinkedName.count() !== 1 || await step75LinkedName.count() !== 1) {
    throw new Error("Editing the remaining linked instance changed the already-unlinked instance or failed to update itself.");
  }
  await page.getByRole("button", { name: "Delete reusable component CI Step 075 Component" }).click();
  if (await page.getByRole("button", { name: "Unlink This Section" }).count() !== 0) {
    throw new Error("Deleting the reusable library entry did not detach its remaining linked instance.");
  }
  if (await step75UnlinkedName.count() !== 1 || await step75LinkedName.count() !== 1) {
    throw new Error("Deleting the reusable component removed or changed preserved section content.");
  }
  if ((await step75SectionNames.first().innerText()).trim() !== step75OriginalTitle) {
    throw new Error("Unrelated original section was changed by unlink/delete operations.");
  }
  console.log("PASS: unlinking one instance preserves its independent content and other links; deleting the library component detaches remaining instances without deleting content or changing unrelated sections.");


} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
