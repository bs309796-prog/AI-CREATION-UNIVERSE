/**
 * Lightweight accessibility checks for user-supplied HTML.
 * This is a publish-time heuristic, not a substitute for browser or assistive-technology testing.
 */
export function auditCustomHtmlAccessibility(source = "") {
  const html = typeof source === "string" ? source : "";
  const findings = [];
  const hasAccessibleName = (attributes = "", innerHTML = "") => {
    if (/\baria-label\s*=\s*(["'])\s*\S[\s\S]*?\1/i.test(attributes)) return true;
    if (/\btitle\s*=\s*(["'])\s*\S[\s\S]*?\1/i.test(attributes)) return true;
    const text = String(innerHTML)
      .replace(/<img\b([^>]*)>/gi, (_match, attrs) => {
        const alt = attrs.match(/\balt\s*=\s*(["'])(.*?)\1/i);
        return alt?.[2]?.trim() || "";
      })
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ")
      .replace(/&(?:amp|lt|gt|quot|apos);/gi, "x")
      .trim();
    return Boolean(text);
  };

  const unnamedLinks = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)]
    .filter(match => !hasAccessibleName(match[1], match[2])).length;
  if (unnamedLinks) {
    findings.push({ code: "unnamed-links", count: unnamedLinks,
      message: `${unnamedLinks} custom HTML link(s) have no discernible text or accessible label.` });
  }

  const unnamedButtons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button\s*>/gi)]
    .filter(match => !hasAccessibleName(match[1], match[2])).length;
  if (unnamedButtons) {
    findings.push({ code: "unnamed-buttons", count: unnamedButtons,
      message: `${unnamedButtons} custom HTML button(s) have no discernible text or accessible label.` });
  }

  const labels = [...html.matchAll(/<label\\b([^>]*)>([\\s\\S]*?)<\\/label\\s*>/gi)];
  const labelledIds = new Set(labels.map(match => match[1].match(/\\bfor\\s*=\\s*(["'])(.*?)\\1/i)?.[2]).filter(Boolean));
  const labelRanges = labels.map(label => [label.index, label.index + label[0].length]);
  const unlabeledControls = [...html.matchAll(/<(input|select|textarea)\\b([^>]*)>/gi)]
    .filter(match => {
      const attrs = match[2] || "";
      if (/\\btype\\s*=\\s*(["'])hidden\\1/i.test(attrs)) return false;
      if (/\\baria-label\\s*=\\s*(["'])\\s*\\S[\\s\\S]*?\\1/i.test(attrs) ||
          /\\baria-labelledby\\s*=\\s*(["'])\\s*\\S[\\s\\S]*?\\1/i.test(attrs)) return false;
      const id = attrs.match(/\\bid\\s*=\\s*(["'])(.*?)\\1/i)?.[2];
      const explicitlyLabelled = Boolean(id && labelledIds.has(id));
      const wrappedByLabel = labelRanges.some(([start, finish]) => match.index > start && match.index < finish);
      return !(explicitlyLabelled || wrappedByLabel);
    }).length;
  if (unlabeledControls) {
    findings.push({ code: "unlabeled-controls", count: unlabeledControls,
      message: `${unlabeledControls} custom HTML form control(s) have no associated label or accessible name.` });
  }

  const untitledFrames = [...html.matchAll(/<iframe\b([^>]*)>/gi)]
    .filter(match => !/\btitle\s*=\s*(["'])\s*\S[\s\S]*?\1/i.test(match[1])).length;
  if (untitledFrames) {
    findings.push({ code: "untitled-frames", count: untitledFrames,
      message: `${untitledFrames} custom HTML iframe(s) are missing a descriptive title.` });
  }

  return findings;
}
