// Quote CSV cells and neutralize spreadsheet formula injection from untrusted visitor input.
export function csvCell(value) {
  const text = String(value ?? "");
  const safeText = /^[\\s\\u0000-\\u001f]*[=+\\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}
