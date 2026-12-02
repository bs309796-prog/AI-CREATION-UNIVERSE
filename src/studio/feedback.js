const SUCCESS_FEEDBACK = /\\b(saved|created|updated|published|loaded|applied|restored|removed|exported|imported|copied|activated|sent successfully|connected)\\b/i;
const WARNING_FEEDBACK = /\\b(warning|blocked|not ready|review|attention|limited|partial|could not verify)\\b/i;
const ERROR_FEEDBACK = /\\b(error|failed|failure|invalid|unavailable|unable|could not|cannot|denied|rejected|timed out|timeout)\\b/i;

export function classifyWebsiteStudioFeedback(message) {
  const value = String(message || "").trim();
  if (!value) return "info";
  if (ERROR_FEEDBACK.test(value)) return "error";
  if (WARNING_FEEDBACK.test(value)) return "warning";
  if (SUCCESS_FEEDBACK.test(value)) return "success";
  return "info";
}
