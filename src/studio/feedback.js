const SUCCESS_FEEDBACK = /\b(saved|created|updated|published|loaded|applied|restored|removed|deleted|archived|exported|imported|copied|activated|connected|opened|added|inserted|duplicated|downloaded|undone|reordered|generated|optimized|renamed|successful|marked as read|sent successfully)\b|लागू कर दिए|तैयार कर दिया|बदलाव लागू कर दिए/i;
const WARNING_FEEDBACK = /\b(warning|blocked|not ready|review|attention|limited|limit|maximum|required|at least one|valid|partial|could not verify)\b|\b(select|choose|add|enter)\b.{0,55}\b(before|first|required|continue)\b|\benter\b.{0,55}\b(name|title|text|value|url|domain|email|price|description)\b|project name not found|already exists|name already in use|duplicate name|\bchoose\b.{0,55}\b(png|jpg|webp|gif|file|image|format)\b|\bpublish\b.{0,55}\bbefore\b.{0,35}\b(connect|connecting|custom domain)\b|\bmust be (?:smaller|less) than\b|not cloud-synced|not trusted|re-publish|re-verify|storage is full|quota exceeded|\b(before|first)\b.{0,35}\b(save|publish|insert|continue)\b|पहले.{0,55}(लिखें|बताइए|बनाइए|चुनें|जोड़ें)/i;
const ERROR_FEEDBACK = /\b(errors?|failed|failure|invalid|unavailable|unable|could not|couldn't|can't|cannot|denied|rejected|timed out|timeout)\b/i;
const ZERO_ISSUE_SUMMARY = /\b(?:0\s+errors?|no errors?)\b/i;
const ZERO_WARNING_SUMMARY = /\b(?:0\s+warnings?|no warnings?)\b/i;

export function classifyWebsiteStudioFeedback(message) {
  const value = String(message || "").trim();
  if (!value) return "info";
  // Explicitly blocked operations must remain errors even if their text also
  // mentions a zero count from a separate quality report.
  if (/\b(blocked|failed|failure|denied|rejected|timed out|timeout)\b/i.test(value)) return "error";
  if (/\bcould not verify\b/i.test(value)) return "warning";
  // A zero-issue summary must not hide a separate operational failure in the same message.
  if (/\b(failed|failure|unavailable|unable|could not|couldn't|can't|cannot|denied|rejected|timed out|timeout)\b/i.test(value)) return "error";
  // A zero-issue quality summary is successful, despite containing the word "errors".
  if (ZERO_ISSUE_SUMMARY.test(value)) {
    if (ZERO_WARNING_SUMMARY.test(value)) return "success";
    return /\b(?:[1-9]\d*\s+warnings?|warning)\b/i.test(value) ? "warning" : "success";
  }
  // Operational failures such as unreadable local project data must outrank
  // the generic negation guard ("could not load" contains "not load").
  if (ERROR_FEEDBACK.test(value)) return "error";
  // This message confirms shortcut removal; “not deleted” only clarifies that the cloud project remains intact.
  if (/removed this cloud-project shortcut.*cloud project itself was not deleted/i.test(value)) return "success";
  if (/\b(not|isn't|is not|wasn't|weren't|was not|were not|hasn't|has not|did not|does not|do not|never)\s+(?:(?:yet|currently|actually|still|successfully|fully|properly|completely)\s+)*(?:been\s+)?(?:save|saved|create|created|generate|generated|optimize|optimized|update|updated|publish|published|load|loaded|apply|applied|restore|restored|remove|removed|delete|deleted|archive|archived|export|exported|import|imported|copy|copied|activate|activated|connect|connected|open|opened|add|added|insert|inserted|duplicate|duplicated|download|downloaded|rename|renamed|undo|undone|reorder|reordered|marked as read|success|successful|successfully)\b/i.test(value)) return "warning";
  if (WARNING_FEEDBACK.test(value)) return "warning";
  if (SUCCESS_FEEDBACK.test(value)) return "success";
  return "info";
}

export function getWebsiteStudioRecoveryGuidance(message) {
  const rawMessage = String(message || "").toLowerCase();
  if (/backup imported locally|not trusted|re-publish|re-verify/.test(rawMessage)) {
    return "This backup was imported locally and its saved hosting/domain status was not trusted. Re-publish the site, verify the new Pages URL and custom-domain DNS/HTTPS status, and only then use or share the new URL. Do not assume the old URL is still active.";
  }
  if (/not cloud-synced/.test(rawMessage)) {
    return "This save is stored only on this device, not in Cloud. Keep the local copy, export a private JSON backup, and use Save to Cloud separately if you need cloud access; verify the cloud project list before relying on synchronization.";
  }
  if (/storage is full|quota exceeded/.test(rawMessage)) {
    return "Device storage is full, so the local save may not have completed. Keep the current editor open, export a private JSON backup if possible, check available device storage, and only then reduce large embedded assets or retry. Do not clear browser data.";
  }
  if (/cloud save limit|1\.5\s*mb/.test(rawMessage)) {
    return "Cloud Save accepts projects up to 1.5 MB. Reduce or replace large embedded images, icons, custom fonts, or custom code, then check the project size again. Keep the editor open and export a private JSON backup before retrying.";
  }
  if (/project size could not be estimated/.test(rawMessage)) {
    return "Keep the current project open and unchanged. Export a private JSON backup first, then retry Cloud Save; if size estimation fails again, preserve the exact message and do not repeatedly retry.";
  }
  if (/zip export blocked|private website owner key|exposed private credentials/.test(rawMessage)) {
    return "Open the pre-publish security report and locate the credential exposure in public page content or custom code. Remove only the exposed secret from public content; keep the private Owner Key secure and never paste or share it.";
  }
  if (/image url must be|valid https image url|valid https icon url/.test(rawMessage)) {
    return "Use a complete HTTPS image or icon URL with a valid hostname and no embedded username, password, or other credentials. Alternatively, upload a supported image file; keep the current section content unchanged.";
  }
  if (/image upload failed|icon upload failed|custom font upload failed|original image must be smaller/.test(rawMessage)) {
    return "Keep the current page and section unchanged. Check the file type and size limit, retry with a smaller supported file, and verify the image or font preview before saving. Do not repeatedly upload the same failing file.";
  }
  if (/could not read saved projects|could not load saved project|could not read local version history|could not delete the local saved copy|could not duplicate the local project|local project rename failed|could not rename the local project/.test(rawMessage)) {
    return "Do not clear browser data or overwrite the current project. Keep the editor open, check available device storage and browser site-data permissions, and confirm whether the local copy still appears before retrying. Export a private backup if the project can still be opened.";
  }
  if (/publish the website before connecting a custom domain/.test(rawMessage)) {
    return "Publish the website first and confirm that its Pages URL opens successfully. Then return to Custom Domain and connect the domain; keep the existing published URL available until DNS and HTTPS are verified.";
  }
  const value = String(message || "").toLowerCase();
  if (/html file|html import|import this html|existing html/.test(value)) {
    return "Keep the current project open. Confirm the selected file is a standalone HTML document within the 5 MB limit; this importer does not import a complete ZIP or folder, and missing relative assets may need to be added separately.";
  }
  if (/daily limit|rate limit|quota|credit|credits/.test(value)) {
    return "Keep your prompt and current project unchanged. Check the displayed usage and remaining credits, wait for the stated reset window if a daily limit was reached, and avoid repeated retries that could consume additional credits.";
  }
  if (/required|maximum|at least one|valid|enter .* valid|enter .* (?:name|title|text|value|url|domain|email|price|description)|project name not found|already exists|name already in use|duplicate name|saved name|choose .* (?:png|jpg|webp|gif|file|image|format)|provide .* valid|select .* before|choose .* before|choose .* continue|select .* section|select .* page|choose .* template|add at least one|before publishing|before saving|पहले.*(?:लिखें|बताइए|बनाइए|चुनें|जोड़ें)/.test(value)) {
    if (/already exists|name already in use|duplicate name/.test(value)) return "Choose a different, unique project name. Keep the existing project unchanged and confirm the intended project before retrying.";
    return "Review the field or item named in the message, complete the required information, and keep your existing page content unchanged. Retry only after the validation requirement is satisfied.";
  }
  if (/inbox|owner key|message|retention/.test(value)) {
    return "Confirm the correct website is selected and its private Owner Key is available. Refresh the inbox once; do not share the Owner Key when reporting a problem.";
  }
  if (/publish|publishing|published|release|rollback|domain/.test(value)) {
    return "Before retrying, check the published URL and release history to confirm whether the operation completed. Keep this editor open and preserve the exact error if the status is unclear.";
  }
  if (/import/.test(value)) {
    return "Keep the current project open and unchanged. Confirm the file is a valid Website Studio private JSON backup with its original Website ID and Owner Key; never paste or share the Owner Key.";
  }
  if (/export|zip|download|file/.test(value)) {
    return "Check browser download permission and available device storage. Keep the project open and use the editor's fallback download option if one is shown.";
  }
  if (/cloud|save|load|project|version|restore/.test(value)) {
    return "Check your connection and confirm the selected project. Preserve any unsaved editor changes before reloading; if the result is uncertain, check the cloud project list before repeating the operation.";
  }
  return "Keep the editor open, review the exact message, and verify the operation's current state before trying again. If it persists, report the exact error without sharing private keys.";
}
