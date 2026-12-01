import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");

const panels = [
  ["Theme Settings", "ws-theme-settings", "Theme settings"],
  ["Database & API Integrations", "ws-integration-settings", "Database and API integrations"],
  ["SEO Settings", "ws-seo-settings", "SEO settings"],
  ["Advanced Code Editor", "ws-advanced-code", "Advanced code editor"]
];

test("editor disclosure controls expose their expanded state and target region", () => {
  for (const [label, id, regionLabel] of panels) {
    assert.match(source, new RegExp('aria-expanded=\\\\{show(?:Theme|Integrations|SEO|Code)\\\\}[^>]*aria-controls="' + id + '"'), label);
    assert.ok(source.includes('id="' + id + '"'), label + " region id");
    assert.ok(source.includes('aria-label="' + regionLabel + '"'), label + " accessible region name");
  }
});

test("mobile editor controls retain usable touch targets and prevent horizontal overflow", () => {
  assert.match(source, /button\s*\{[^}]*min-height:\s*44px/s);
  assert.match(source, /input, \.website-studio-workspace textarea, \.website-studio-workspace select \{[^}]*max-width:\s*100%/s);
  assert.match(source, /\.studio-accordion-content \{[^}]*min-width:\s*0/);
  assert.match(source, /@media \(max-width:\s*900px\)/);
});

test("HTML import counts relative media assets before sanitization removes unsupported paths", () => {
  const parserStart = source.indexOf("function parseImportedExistingHTML");
  const assetCount = source.indexOf("const unbundledAssetCount", parserStart);
  const sanitizer = source.indexOf('document.querySelectorAll("script, iframe, object, embed, base, meta[http-equiv]")', parserStart);
  assert.ok(parserStart >= 0, "HTML import parser exists");
  assert.ok(assetCount > parserStart, "relative asset count is computed inside the parser");
  assert.ok(sanitizer > assetCount, "asset references are counted before unsafe nodes are removed");
  assert.match(source.slice(parserStart, source.indexOf("export default function WebsiteStudio", parserStart)), /relative image or media asset reference/);
});


test("Android touch styles give visible file and colour pickers usable targets", () => {
  assert.match(styles, /@media \(hover:\s*none\) and \(pointer:\s*coarse\)/);
  assert.match(styles, /input\[type="file"\]:not\(\[hidden\]\)[\s\S]*?min-height:\s*48px\s*!important/);
  assert.match(styles, /::file-selector-button[\s\S]*?min-height:\s*36px/);
  assert.match(styles, /input\[type="color"\][\s\S]*?min-height:\s*44px\s*!important/);
});


test("page rename and delete use an accessible in-app dialog instead of native browser prompts", () => {
  assert.match(source, /setPageDialog\(\{ type: "rename", pageId, value:/);
  assert.match(source, /setPageDialog\(\{ type: "delete", pageId, value:/);
  assert.match(source, /role="dialog"[\s\S]*?aria-modal="true"/);
  assert.match(source, /aria-labelledby="ws-page-dialog-title"/);
  assert.match(source, /aria-describedby="ws-page-dialog-description"/);
  assert.match(source, /maxHeight: "min\(90dvh, 620px\)"/);
  assert.match(source, /safe-area-inset-top/);
  assert.match(source, /const submitPageRename/);
  assert.match(source, /const confirmPageDelete/);
});


test("local project rename uses the responsive in-app name dialog", () => {
  assert.match(source, /setPageDialog\(\{ type: "rename-local-project", projectName: name, value: name \}\)/);
  assert.match(source, /rename-local-project/);
  assert.match(source, /local version history will be moved with it/);
  assert.doesNotMatch(source, /window\.prompt\("Enter a new project name:/);
});


test("template replacement uses the accessible in-app confirmation dialog", () => {
  assert.match(source, /setPageDialog\(\{ type: "confirm-template", templateId:/);
  assert.match(source, /const confirmApplyTemplate/);
  assert.match(source, /Applying the " \+ pageDialog\.value \+ " template replaces the current pages and custom code/);
  assert.doesNotMatch(source, /window\.confirm\("Apply this template\?/);
});


test("local project deletion uses a scoped mobile confirmation dialog", () => {
  assert.match(source, /type: "confirm-delete-local-project"/);
  assert.match(source, /const confirmDeleteSavedProject/);
  assert.match(source, /Its cloud copy and published website will remain unchanged/);
  assert.doesNotMatch(source, /window\.confirm\(\`Delete the local saved copy/);
});


test("saved-project loading and overwrite use responsive in-app dialogs", () => {
  assert.match(source, /type: "load-local-project", projectNames: names/);
  assert.match(source, /const confirmLoadLocalProject/);
  assert.match(source, /type: "confirm-overwrite-local-project"/);
  assert.match(source, /const confirmOverwriteLocalProject/);
  assert.doesNotMatch(source, /window\.prompt\("Saved projects on this device:/);
  assert.doesNotMatch(source, /window\.confirm\(\`A project named/);
});

test("cloud release restore and project deletion use the shared confirmation dialog", () => {
  assert.match(source, /action: "restore-shared-release"/);
  assert.match(source, /action: "restore-cloud-version"/);
  assert.match(source, /action: "delete-cloud-project"/);
  assert.match(source, /const confirmDialogAction/);
  assert.doesNotMatch(source, /window\.confirm\("Restore this website release/);
  assert.doesNotMatch(source, /window\.confirm\(\`Restore cloud version/);
});


test("custom-domain remove and primary actions use explicit in-app confirmations", () => {
  assert.match(source, /action: "manage-shared-domain"/);
  assert.match(source, /action: "remove-pages-custom-domain"/);
  assert.match(source, /Set primary custom domain\?/);
  assert.match(source, /remove the old DNS CNAME and validation TXT records/);
  assert.doesNotMatch(source, /window\.confirm\(/);
});


test("Owner Inbox deletion and local history restore use explicit mobile confirmations", () => {
  assert.match(source, /action: "delete-inbox-message"/);
  assert.match(source, /action: "restore-local-history-version"/);
  assert.match(source, /const confirmDialogAction/);
  assert.doesNotMatch(source, /window\.confirm\("Delete this contact message permanently/);
  assert.doesNotMatch(source, /window\.confirm\(\`Restore version/);
});


test("shared dialogs keep keyboard focus inside and support Escape cancellation", () => {
  assert.match(source, /if \(event\.key === "Escape"\)[\s\S]*?setPageDialog\(null\)/);
  assert.match(source, /if \(event\.key === "Tab"\)[\s\S]*?focusable\[0\][\s\S]*?focusable\[focusable\.length - 1\]/);
  assert.match(source, /autoFocus=!\["rename", "rename-local-project", "load-local-project"\]\.includes\(pageDialog\.type\)/);
});


test("active Website Studio component contains no native browser prompt, confirm or alert calls", () => {
  assert.doesNotMatch(source, /window\.(?:prompt|confirm|alert)\s*\(/);
});
