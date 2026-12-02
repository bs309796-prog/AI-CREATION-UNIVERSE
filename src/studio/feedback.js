const SUCCESS_FEEDBACK = /\b(saved|created|updated|published|loaded|applied|restored|removed|exported|imported|copied|activated|sent successfully|connected)\b/i;
const WARNING_FEEDBACK = /\b(warning|blocked|not ready|review|attention|limited|partial|could not verify)\b/i;
const ERROR_FEEDBACK = /\b(errors?|failed|failure|invalid|unavailable|unable|could not|cannot|denied|rejected|timed out|timeout)\b/i;

export function classifyWebsiteStudioFeedback(message) {
  const value = String(message || "").trim();
  if (!value) return "info";
  if (ERROR_FEEDBACK.test(value)) return "error";
  if (WARNING_FEEDBACK.test(value)) return "warning";
  if (SUCCESS_FEEDBACK.test(value)) return "success";
  return "info";
}


export function getWebsiteStudioRecoveryGuidance(message) {
  const value = String(message || "").toLowerCase();
  if (/publish|release|rollback|restore|domain/.test(value)) {
    return "Before retrying, check the published URL and release history to confirm whether the operation completed. Keep this editor open and preserve the exact error if the status is unclear.";
  }
  if (/inbox|owner key|message|retention/.test(value)) {
    return "Confirm the correct website is selected and its private Owner Key is available. Refresh the inbox once; do not share the Owner Key when reporting a problem.";
  }
  if (/cloud|save|load|project|version/.test(value)) {
    return "Check your connection and confirm the selected project. Preserve any unsaved editor changes before reloading; if the result is uncertain, check the cloud project list before repeating the operation.";
  }
  if (/export|import|zip|download|file/.test(value)) {
    return "Check browser download permission and available device storage. Keep the project open and use the editor's fallback download option if one is shown.";
  }
  return "Keep the editor open, review the exact message, and verify the operation's current state before trying again. If it persists, report the exact error without sharing private keys.";
}
