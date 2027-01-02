import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getWebsitePageFileName, getWebsitePageHref } from "../src/studio/website-routing.js";
import { safeImageSource } from "../src/studio/website-images.js";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const exportStart = source.indexOf("const exportWebsite = async () =>");
const exportEnd = source.indexOf("const uploadMediaLibraryAsset =", exportStart);
assert.ok(exportStart >= 0 && exportEnd > exportStart);
const exportHandler = source.slice(exportStart, exportEnd);

test("every website page is added to the ZIP using the same filename as exported navigation", () => {
  assert.equal(getWebsitePageFileName("index"), "index.html");
  assert.equal(getWebsitePageHref("index"), "./index.html");
  assert.equal(getWebsitePageFileName("about-us"), "about-us.html");
  assert.equal(getWebsitePageHref("about-us"), "./about-us.html");
  assert.match(source, /const targetHref = getWebsitePageHref\(p\.slug\)/);
  assert.match(exportHandler, /const offlinePages = website\.pages\.map\(page =>/);
  assert.match(exportHandler, /html: makePageHTML\(website, page, "", \{ mode: "export" \}\)/);
  assert.match(exportHandler, /buildOfflineWebsitePageHTML\(page\.html, offlinePages, page\.slug\)/);
  assert.match(exportHandler, /zip\.file\(getWebsitePageFileName\(page\.slug\), offlineHTML\)/);
});

test("ZIP contains sitemap, robots, editable custom source and a usage README", () => {
  for (const path of [
    'zip.file("sitemap.xml", seoFiles.sitemap)',
    'zip.file("robots.txt", seoFiles.robots)',
    'zip.file("source/custom.html", customCode.html || "")',
    'zip.file("source/styles.css", customCode.css || "")',
    'zip.file("source/script.js", customCode.js || "")',
    'zip.file("README.txt"'
  ]) assert.ok(exportHandler.includes(path), path);
  assert.match(exportHandler, /First extract the entire ZIP into one folder, then open the extracted index\.html/);
});

test("React source export includes the app entry point, package manifest, Vite config and embedded font assets", () => {
  for (const path of [
    'zip.file("react-source/src/App.jsx"',
    'zip.file("react-source/src/main.jsx"',
    'zip.file("react-source/src/style.css"',
    'zip.file("react-source/index.html"',
    'zip.file("react-source/package.json"',
    'zip.file("react-source/vite.config.js"',
    'zip.file("react-source/README.txt"'
  ]) assert.ok(exportHandler.includes(path), path);
  assert.match(exportHandler, /react-source\/public\/fonts\/\$\{fileName\}/);
  assert.ok(exportHandler.includes("base64,([A-Za-z0-9+/]+={0,2})"));
});

test("page HTML embeds custom font data and renders image, video, audio and captions markup", () => {
  assert.match(source, /const customFontCSS = buildCustomFontFaceCSS\(website\.customFonts\)/);
  assert.match(source, /\$\{customFontCSS\}/);
  assert.match(source, /const media = renderWebsiteMediaMarkup\(section\)/);
  assert.match(source, /safeImageSource\(section\.image\)/);
  const embeddedImage = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal(safeImageSource(embeddedImage), embeddedImage);
});

test("export records media rights and blocks private credentials before ZIP generation", () => {
  assert.match(exportHandler, /securityErrors\.length/);
  assert.match(exportHandler, /ZIP export blocked: remove the private Website Owner Key or exposed private credentials/);
  assert.match(exportHandler, /buildExportedMediaRightsManifest\(collectWebsiteMediaAssets\(website\), website\.importedMediaRightsManifest\)/);
  assert.match(exportHandler, /if \(mediaRightsManifest\) zip\.file\("MEDIA-RIGHTS\.txt", mediaRightsManifest\)/);
});


test("ZIP export keeps nested styles, embedded images/fonts, and every offline navigation target together", () => {
  assert.ok(exportHandler.includes('zip.file("source/styles.css", customCode.css || "")'));
  assert.ok(exportHandler.includes('zip.file("react-source/src/style.css"'));
  assert.match(exportHandler, /react-source\/public\/fonts\/\$\{fileName\}/);
  assert.match(exportHandler, /src:url\("\/fonts\/\$\{fileName\}"\)/);
  assert.match(source, /const customFontCSS = buildCustomFontFaceCSS\(website\.customFonts\)/);
  assert.match(source, /\$\{customFontCSS\}[\s\S]*?\$\{customCSS\}/);
  assert.match(source, /safeImageSource\(section\.image\)/);
  assert.match(source, /buildOfflineWebsitePageHTML\(page\.html, offlinePages, page\.slug\)/);
  assert.match(exportHandler, /zip\.file\(getWebsitePageFileName\(page\.slug\), offlineHTML\)/);
});


test("exported static pages do not depend on the Website Studio preview bridge", () => {
  assert.match(source, /if \(publishContext\.mode === "export"\)[\s\S]*?data-acu-offline-page/);
  assert.match(exportHandler, /buildOfflineWebsitePageHTML\(page\.html, offlinePages, page\.slug\)/);
  assert.doesNotMatch(exportHandler, /acu-website-preview:navigate/);
  assert.match(exportHandler, /First extract the entire ZIP into one folder, then open the extracted index\.html/);
});

test("offline navigation is self-contained and does not fetch the ACU editor runtime", async () => {
  const offlineSource = await readFile(new URL("../src/studio/offline-website-navigation.js", import.meta.url), "utf8");
  assert.match(offlineSource, /<script type="application\/json" id="acu-offline-pages">/);
  assert.match(offlineSource, /document\.addEventListener\("click"/);
  assert.match(offlineSource, /window\.addEventListener\("hashchange"/);
  assert.doesNotMatch(offlineSource, /fetch\s*\(|import\s*\(|https?:\/\//i);
});

test("export README discloses integrations that still require an online backend", () => {
  assert.match(exportHandler, /Contact forms send messages to the AI Creation Universe contact service/);
  assert.match(exportHandler, /If you host this ZIP on an unrelated third-party domain, configure your own backend endpoint/);
  assert.match(exportHandler, /never put your private Owner Key in public files/);
});
