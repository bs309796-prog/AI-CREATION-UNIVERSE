import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifyWebsiteStudioFeedback, getWebsiteStudioRecoveryGuidance } from "../src/studio/feedback.js";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("global Website Studio feedback is announced accessibly", () => {
  assert.match(source, /role=\{messageSeverity === "error" \? "alert" : "status"\}/);
  assert.match(source, /aria-live=\{messageSeverity === "error" \|\| messageSeverity === "warning" \? "assertive" : "polite"\}/);
  assert.match(source, /aria-atomic="true" data-feedback-severity=\{messageSeverity\}/);
  assert.match(source, /getWebsiteStudioRecoveryGuidance\(message\)/);
});

test("Cloud, Owner Inbox and shared-release workflows expose loading announcements", () => {
  assert.match(source, /cloudLoading && <p role="status" aria-live="polite" aria-atomic="true"[^>]*>Website Studio operation in progress/);
  assert.match(source, /inboxLoading && <p role="status" aria-live="polite" aria-atomic="true"[^>]*>Owner Inbox is loading/);
  assert.match(source, /sharedReleaseLoading && <span role="status" aria-live="polite">Loading shared release history/);
});

test("Blog CMS and Store Manager expose loading announcements", () => {
  assert.match(source, /blogLoading && <span role="status" aria-live="polite"[^>]*>Loading articles/);
  assert.match(source, /storeLoading && <span role="status" aria-live="polite"[^>]*>Loading store data/);
});

test("Blog and Store admin lists distinguish first-use empty from filtered-empty states", () => {
  assert.match(source, /blogPosts\.length \? "No articles match the current search and status filter\." : "No CMS articles loaded yet/);
  assert.match(source, /storeCategories\.length \? "No categories match your search\." : "No categories created yet\."/);
  assert.match(source, /storeProducts\.length \? "No products match the current search or catalog filter\." : "No catalog products loaded/);
  assert.match(source, /storeOrders\.length \? "No orders match the current search or status filter\." : "No customer orders loaded\."/);
});



test("Blog and Store empty/filtered-empty result messages are announced politely", () => {
  const emptyStates = [
    /<p role="status" aria-live="polite" aria-atomic="true"[^>]*>\{blogPosts\.length \?/,
    /<p role="status" aria-live="polite" aria-atomic="true"[^>]*>\{storeCategories\.length \?/,
    /<p role="status" aria-live="polite" aria-atomic="true"[^>]*>\{storeProducts\.length \?/,
    /<p role="status" aria-live="polite" aria-atomic="true"[^>]*>\{storeOrders\.length \?/
  ];
  for (const pattern of emptyStates) assert.match(source, pattern);
});

test("feedback severity classification distinguishes success, warning, error and info", () => {
  assert.equal(classifyWebsiteStudioFeedback("Website published successfully."), "success");
  assert.equal(classifyWebsiteStudioFeedback("Publishing blocked: fix errors first."), "error");
  assert.equal(classifyWebsiteStudioFeedback("Shared hosting is not ready."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("Choose a template to continue."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("Template gallery is available."), "info");
  assert.equal(classifyWebsiteStudioFeedback(""), "info");
});

test("error feedback uses assertive alert semantics while non-errors use status", () => {
  assert.match(source, /role=\{messageSeverity === "error" \? "alert" : "status"\}/);
  assert.match(source, /aria-live=\{messageSeverity === "error" \|\| messageSeverity === "warning" \? "assertive" : "polite"\}/);
  assert.match(source, /data-feedback-severity=\{messageSeverity\}/);
});



test("recovery guidance is contextual and avoids exposing private credentials", () => {
  assert.match(getWebsiteStudioRecoveryGuidance("Publishing failed"), /published URL and release history/);
  assert.match(getWebsiteStudioRecoveryGuidance("Cloud project could not be saved"), /unsaved editor changes/);
  assert.match(getWebsiteStudioRecoveryGuidance("Owner Inbox could not be loaded"), /do not share the Owner Key/);
  assert.match(getWebsiteStudioRecoveryGuidance("ZIP export failed"), /browser download permission/);
  assert.match(getWebsiteStudioRecoveryGuidance("Unexpected failure"), /without sharing private keys/);
});


test("cloud version restore errors use cloud recovery, not publish recovery", () => {
  const guidance = getWebsiteStudioRecoveryGuidance("Cloud version restore failed.");
  assert.match(guidance, /unsaved editor changes/);
  assert.doesNotMatch(guidance, /published URL and release history/);
});

test("project import errors preserve the current project and explain private backup requirements", () => {
  const guidance = getWebsiteStudioRecoveryGuidance("Project import failed.");
  assert.match(guidance, /current project open and unchanged/);
  assert.match(guidance, /private JSON backup/);
  assert.doesNotMatch(guidance, /cloud project list/);
});

test("shared release rollback errors still use publish recovery guidance", () => {
  assert.match(getWebsiteStudioRecoveryGuidance("Shared release rollback failed."), /published URL and release history/);
});


test("zero-error quality checks are not misclassified as failures", () => {
  assert.equal(classifyWebsiteStudioFeedback("Pre-publish check complete: 0 error(s), 0 warning(s)."), "success");
  assert.equal(classifyWebsiteStudioFeedback("Pre-publish check complete: 0 error(s), 2 warning(s)."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("No errors found."), "success");
  assert.equal(classifyWebsiteStudioFeedback("Publishing blocked: fix 0 errors first."), "error");
  assert.equal(classifyWebsiteStudioFeedback("Pre-publish check complete: 0 errors, 0 warnings. Remote service unavailable."), "error");
  assert.equal(classifyWebsiteStudioFeedback("Pre-publish check complete: 0 errors, 0 warnings. Could not load release status."), "error");
});


test("HTML import recovery is distinct from private project JSON import", () => {
  const guidance = getWebsiteStudioRecoveryGuidance("Could not import this HTML file.");
  assert.match(guidance, /standalone HTML document/);
  assert.match(guidance, /does not import a complete ZIP or folder/);
  assert.doesNotMatch(guidance, /Owner Key/);
});

test("a failed verification message is a warning, not a hard operation error", () => {
  assert.equal(classifyWebsiteStudioFeedback("Could not verify optional external image URL."), "warning");
});


test("negated success wording is never announced as a success", () => {
  assert.equal(classifyWebsiteStudioFeedback("Website has not been published."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("Cloud project was not saved."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("Website published successfully."), "success");
});


test("qualified negations and contracted failures never produce false success", () => {
  for (const message of [
    "The website was not successfully published.",
    "Cloud project was not fully saved.",
    "The domain is not properly connected.",
    "The image was not completely optimized."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "warning", message);
  }
  for (const message of [
    "Cloud save couldn't complete.",
    "The website can't be published right now."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "error", message);
  }
  assert.equal(classifyWebsiteStudioFeedback("The website was successfully published."), "success");
});

test("common Website Studio management actions are classified as success", () => {
  for (const message of [
    "Article deleted.",
    "Product archived.",
    "Message marked as read.",
    "Contact message deleted.",
    "Account cloud project opened.",
    "Image URL added.",
    "Reusable component inserted into the selected page.",
    "Last change undone."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "success", message);
  }
});

test("negative management outcomes are not classified as success", () => {
  assert.equal(classifyWebsiteStudioFeedback("The article was not deleted."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("The product was not archived."), "warning");
});


test("generation limits and validation constraints are warnings with useful recovery guidance", () => {
  assert.equal(classifyWebsiteStudioFeedback("Daily limit reached. Try again later."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("Maximum 8 pages allowed."), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance("Daily limit reached; 1 credit remains."), /remaining credits/);
  assert.match(getWebsiteStudioRecoveryGuidance("Maximum 8 pages allowed."), /validation requirement/);
});


test("invalid input prompts are warnings and direct users to correct fields", () => {
  assert.equal(classifyWebsiteStudioFeedback("Enter a valid product price."), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance("Enter a valid product price."), /complete the required information/);
});


test("past-tense and auxiliary negations cannot produce false success", () => {
  assert.equal(classifyWebsiteStudioFeedback("The website wasn't published."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("The cloud project did not save."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("The product was not archived."), "warning");
});


test("missing editor prerequisites are actionable warnings, not neutral info", () => {
  for (const message of [
    "Select a section before saving it as a reusable component.",
    "Select a page before inserting a reusable component.",
    "Add at least one page before publishing.",
    "Choose a template to continue.",
    "पहले अपनी website का idea लिखें।",
    "पहले बताइए कि मौजूदा वेबसाइट में क्या बदलाव चाहिए।"
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "warning", message);
    assert.match(getWebsiteStudioRecoveryGuidance(message), /complete the required information/);
  }
  assert.equal(classifyWebsiteStudioFeedback("Choose a template to continue."), "warning");
});


test("successful AI generation and optimization messages are classified as success", () => {
  assert.equal(classifyWebsiteStudioFeedback("AI Website successfully generated!"), "success");
  assert.equal(classifyWebsiteStudioFeedback("AI generated a new website."), "success");
  assert.equal(classifyWebsiteStudioFeedback("Image optimized to 240 KB and added to the selected section."), "success");
});


test("negated AI generation and optimization outcomes cannot produce false success", () => {
  for (const message of [
    "AI website was not generated.",
    "The website wasn't generated.",
    "Image was not optimized.",
    "The image did not optimize."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "warning", message);
  }
  assert.equal(classifyWebsiteStudioFeedback("AI website generated successfully."), "success");
  assert.equal(classifyWebsiteStudioFeedback("Image optimized successfully."), "success");
});


test("required reusable-component naming is actionable validation feedback", () => {
  const message = "Enter a name for this reusable component.";
  assert.equal(classifyWebsiteStudioFeedback(message), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance(message), /complete the required information/);
});


test("local project lookup and image format prerequisites are actionable warnings", () => {
  for (const message of [
    "Project name not found. Please choose an exact saved name.",
    "Choose a PNG, JPG, WebP or GIF image."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "warning", message);
    assert.match(getWebsiteStudioRecoveryGuidance(message), /complete the required information/);
  }
});


test("cloud save and project rename confirmations are classified as success", () => {
  for (const message of [
    "Cloud save successful — version 4.",
    "Cloud project renamed successfully.",
    "Local project renamed."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "success", message);
  }
  assert.equal(classifyWebsiteStudioFeedback("Cloud save was not successful."), "warning");
  assert.equal(classifyWebsiteStudioFeedback("The project was not renamed."), "warning");
});

test("duplicate project-name conflicts are actionable warnings", () => {
  const message = "A project with that name already exists.";
  assert.equal(classifyWebsiteStudioFeedback(message), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance(message), /different, unique project name/);
});


test("Cloud Save size limits and estimation failures have safe recovery guidance", () => {
  const limit = "Cloud Save limit is 1.5 MB. Reduce embedded images, icons, custom fonts or custom code, then try again.";
  assert.equal(classifyWebsiteStudioFeedback(limit), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance(limit), /up to 1.5 MB/);
  const estimate = "Project size could not be estimated. Export a private JSON backup before trying Cloud Save.";
  assert.equal(classifyWebsiteStudioFeedback(estimate), "error");
  assert.match(getWebsiteStudioRecoveryGuidance(estimate), /private JSON backup first/);
});

test("blocked ZIP export protects private Owner Key while explaining public-secret cleanup", () => {
  const message = "ZIP export blocked: remove the private Website Owner Key or exposed private credentials from public content first.";
  assert.equal(classifyWebsiteStudioFeedback(message), "error");
  const guidance = getWebsiteStudioRecoveryGuidance(message);
  assert.match(guidance, /pre-publish security report/);
  assert.match(guidance, /keep the private Owner Key secure/);
});

test("image URL and upload failures have image-specific recovery", () => {
  const url = "Image URL must be a valid HTTPS address without embedded credentials.";
  assert.equal(classifyWebsiteStudioFeedback(url), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance(url), /complete HTTPS image or icon URL/);
  const upload = "Image upload failed. Please try another image.";
  assert.equal(classifyWebsiteStudioFeedback(upload), "error");
  assert.match(getWebsiteStudioRecoveryGuidance(upload), /file type and size limit/);
  assert.equal(classifyWebsiteStudioFeedback("Original image must be smaller than 5 MB."), "warning");
});

test("local project and version-history failures warn users not to clear browser data", () => {
  for (const message of [
    "Could not read saved projects on this device.",
    "Could not load saved project. The local project data may be damaged.",
    "Could not read local version history.",
    "Could not delete the local saved copy.",
    "Could not duplicate the local project. Device storage may be full."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "error", message);
    assert.match(getWebsiteStudioRecoveryGuidance(message), /Do not clear browser data/);
  }
});

test("custom-domain connection prerequisite clearly requires a published website", () => {
  const message = "Publish the website before connecting a custom domain.";
  assert.equal(classifyWebsiteStudioFeedback(message), "warning");
  assert.match(getWebsiteStudioRecoveryGuidance(message), /Publish the website first/);
});


test("local-only saves are not announced as cloud-synced success", () => {
  for (const message of [
    "Existing project updated on this device. It is not cloud-synced.",
    "New project saved on this device. It is not cloud-synced."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "warning", message);
    assert.match(getWebsiteStudioRecoveryGuidance(message), /stored only on this device, not in Cloud/);
  }
});

test("locally imported backups warn that prior hosting status is untrusted", () => {
  const message = "Backup imported locally. Saved hosting/domain status was not trusted; re-publish and re-verify before using the old URL.";
  assert.equal(classifyWebsiteStudioFeedback(message), "warning");
  const guidance = getWebsiteStudioRecoveryGuidance(message);
  assert.match(guidance, /Re-publish the site/);
  assert.match(guidance, /Do not assume the old URL is still active/);
});

test("device storage quota failures recommend backup before cleanup", () => {
  const message = "Device storage is full. Export JSON or remove large images.";
  assert.equal(classifyWebsiteStudioFeedback(message), "warning");
  const guidance = getWebsiteStudioRecoveryGuidance(message);
  assert.match(guidance, /export a private JSON backup/);
  assert.match(guidance, /Do not clear browser data/);
});


test("HTML import failures use HTML-specific guidance before generic private-backup guidance", () => {
  for (const message of [
    "Could not import this HTML file.",
    "Invalid HTML file. Please choose a standalone HTML document."
  ]) {
    const guidance = getWebsiteStudioRecoveryGuidance(message);
    assert.match(guidance, /standalone HTML document/);
    assert.match(guidance, /does not import a complete ZIP or folder/);
    assert.doesNotMatch(guidance, /private JSON backup/);
  }
});

test("delayed and currently incomplete operations are never classified as success", () => {
  for (const message of [
    "The website is not yet published.",
    "The cloud project has not yet been saved.",
    "The domain is not currently connected.",
    "The image is not still optimized.",
    "The release isn't yet published.",
    "The project has not actually been imported."
  ]) {
    assert.equal(classifyWebsiteStudioFeedback(message), "warning", message);
  }
  assert.equal(classifyWebsiteStudioFeedback("The website is currently published."), "success");
});

test("cloud shortcut removal stays successful when clarifying the cloud project was retained", () => {
  const message = "Removed this cloud-project shortcut from this device. The cloud project itself was not deleted.";
  assert.equal(classifyWebsiteStudioFeedback(message), "success");
  assert.match(getWebsiteStudioRecoveryGuidance(message), /cloud project list/);
});

test("reusable component capacity guidance is announced as a warning", () => {
  assert.equal(classifyWebsiteStudioFeedback("Maximum 30 reusable components reached. Delete one before saving another."), "warning");
});


test("pre-publish security audit scans custom font metadata used in exported CSS", () => {
  const start = source.indexOf("const publicWebsiteSource = JSON.stringify({");
  const end = source.indexOf("\n  });", start);
  assert.ok(start >= 0 && end > start, "public export security payload must exist");
  assert.match(source.slice(start, end), /customFonts:\s*website\.customFonts/);
});


test("Website Studio provides a beginner quick-start guide with safe backup and publish guidance", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /New here\? Quick start guide/);
  assert.match(source, /Describe your website/);
  assert.match(source, /Build your pages/);
  assert.match(source, /Check every screen/);
  assert.match(source, /Save a backup/);
  assert.match(source, /never share it publicly/);
  assert.match(source, /Publish when ready/);
});


test("every asynchronous Blog, Store, Owner Inbox, Cloud and shared-release loading action clears its busy state after success or failure", () => {
  const operations = [
    ["loadBlogCMS", "BlogLoading"], ["saveBlogDraft", "BlogLoading"],
    ["createBlogCategory", "BlogLoading"], ["saveBlogCategory", "BlogLoading"],
    ["deleteBlogCategory", "BlogLoading"], ["deleteBlogPost", "BlogLoading"],
    ["loadStoreWorkspace", "StoreLoading"], ["saveStoreSettings", "StoreLoading"],
    ["saveStoreCategory", "StoreLoading"], ["deleteStoreCategory", "StoreLoading"],
    ["saveStoreProduct", "StoreLoading"], ["archiveStoreProduct", "StoreLoading"],
    ["updateStoreOrderStatus", "StoreLoading"], ["markStoreOrderPaid", "StoreLoading"],
    ["loadOwnerInbox", "InboxLoading"], ["saveOwnerInboxRetention", "InboxLoading"],
    ["markOwnerInboxMessageRead", "InboxLoading"], ["deleteOwnerInboxMessage", "InboxLoading"],
    ["exportOwnerInboxCSV", "InboxLoading"], ["openCloudProjectEntry", "CloudLoading"],
    ["loadSharedReleases", "SharedReleaseLoading"], ["restoreSharedRelease", "CloudLoading"],
    ["publishWebsite", "CloudLoading"], ["manageSharedDomain", "CloudLoading"],
    ["addCustomDomain", "CloudLoading"], ["refreshCustomDomain", "CloudLoading"],
    ["saveCloudProject", "CloudLoading"], ["loadCloudProject", "CloudLoading"],
    ["loadCloudHistory", "CloudLoading"], ["restoreCloudVersion", "CloudLoading"],
    ["renameCloudProject", "CloudLoading"], ["deleteCloudProject", "CloudLoading"],
    ["duplicateCloudProject", "CloudLoading"]
  ];

  for (const [name, state] of operations) {
    const start = source.indexOf(`const ${name} =`);
    assert.ok(start >= 0, `missing loading operation: ${name}`);
    const next = source.indexOf("\n  const ", start + 1);
    const handler = source.slice(start, next < 0 ? source.length : next);
    assert.match(handler, new RegExp(`set${state}\\(true\\)`), `${name} must enter its busy state`);
    assert.match(handler, /catch\s*\(/, `${name} must handle operation errors`);
    assert.match(handler, /finally\s*\{[\s\S]*?set(?:Blog|Store|Inbox|Cloud|SharedRelease)Loading\(false\)/, `${name} must always clear its busy state`);
  }
});
