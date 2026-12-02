/**
 * Lightweight accessibility checks for user-supplied HTML.
 * This is a publish-time heuristic, not a substitute for browser or assistive-technology testing.
 */
export function auditCustomHtmlAccessibility(source = "") {
  const html = typeof source === "string" ? source : "";
  const findings = [];
  const getTextContent = value => String(value)
    .replace(/<img\b([^>]*)>/gi, (_match, attrs) => {
      const alt = attrs.match(/\balt\s*=\s*(["'])(.*?)\1/i);
      return alt?.[2]?.trim() || "";
    })
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;?|&(?:nonbreakingspace|ensp|emsp|emsp13|emsp14|thinsp|hairsp|verythinspace|mediumspace|thickspace|numsp|puncsp|tab|newline);|&#(?:0*9|0*10|0*13|0*32|x0*a|x0*d|x0*20);?/gi, " ")
    .replace(/&(?:amp|lt|gt|quot|apos);/gi, "x")
    .trim();
  const getAttributeValue = (attributes, name) => {
    const match = String(attributes).match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
    return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
  };
  const referencedTextById = new Map();
  for (const match of html.matchAll(/<([a-z][\w:-]*)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
    const id = match[2].match(/\bid\s*=\s*(["'])(.*?)\1/i)?.[2]?.trim();
    if (id && !referencedTextById.has(id)) referencedTextById.set(id, getTextContent(match[3]));
  }
  for (const match of html.matchAll(/<([a-z][\w:-]*)\b([^>]*)\/?\s*>/gi)) {
    const id = match[2].match(/\bid\s*=\s*(["'])(.*?)\1/i)?.[2]?.trim();
    if (id && !referencedTextById.has(id)) referencedTextById.set(id, "");
  }
  const hasAccessibleName = (attributes = "", innerHTML = "") => {
    const ariaLabel = attributes.match(/\baria-label\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (ariaLabel && getTextContent(ariaLabel)) return true;
    const labelledBy = attributes.match(/\baria-labelledby\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (labelledBy) {
      const referencedText = labelledBy.trim().split(/\s+/)
        .map(id => referencedTextById.get(id) || "")
        .filter(Boolean)
        .join(" ")
        .trim();
      if (referencedText) return true;
    }
    const title = attributes.match(/\btitle\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (title && getTextContent(title)) return true;
    return Boolean(getTextContent(innerHTML));
  };

  const imagesWithoutAlt = [...html.matchAll(/<img\b([^>]*)>/gi)]
    .filter(match => {
      const alt = match[1].match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      if (!alt) return true;
      const value = alt[1] ?? alt[2] ?? alt[3] ?? "";
      return Boolean(value) && !getTextContent(value);
    }).length;
  if (imagesWithoutAlt) {
    findings.push({ code: "images-missing-alt", count: imagesWithoutAlt,
      message: `${imagesWithoutAlt} custom HTML image(s) are missing alt text; describe informative images or use alt="" for decorative images.` });
  }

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

  const labels = [...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label\s*>/gi)];
  const meaningfulLabels = labels.filter(match => Boolean(getTextContent(match[2])));
  const labelledIds = new Set(meaningfulLabels
    .map(match => match[1].match(/\bfor\s*=\s*(["'])(.*?)\1/i)?.[2])
    .filter(Boolean));
  const labelRanges = meaningfulLabels.map(label => [label.index, label.index + label[0].length]);
  const unlabeledControls = [...html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)]
    .filter(match => {
      const attrs = match[2] || "";
      const inputType = getAttributeValue(attrs, "type")?.toLowerCase();
      if (inputType === "hidden") return false;
      if (hasAccessibleName(attrs, "")) return false;
      const inputType = getAttributeValue(attrs, "type")?.toLowerCase();
      if (inputType === "image") {
        const alt = getAttributeValue(attrs, "alt");
        if (alt && getTextContent(alt)) return false;
      }
      if (["button", "submit", "reset"].includes(inputType)) {
        const value = getAttributeValue(attrs, "value");
        if (value && getTextContent(value)) return false;
      }
      const id = attrs.match(/\bid\s*=\s*(["'])(.*?)\1/i)?.[2];
      const explicitlyLabelled = Boolean(id && labelledIds.has(id));
      const wrappedByLabel = labelRanges.some(([start, finish]) => match.index > start && match.index < finish);
      return !(explicitlyLabelled || wrappedByLabel);
    }).length;
  if (unlabeledControls) {
    findings.push({ code: "unlabeled-controls", count: unlabeledControls,
      message: `${unlabeledControls} custom HTML form control(s) have no associated label or accessible name.` });
  }

  const idCounts = new Map();
  for (const match of html.matchAll(/\bid\s*=\s*(["'])(.*?)\1/gi)) {
    const id = match[2].trim();
    if (id) idCounts.set(id, (idCounts.get(id) || 0) + 1);
  }
  const duplicateIdCount = [...idCounts.values()].filter(count => count > 1).length;
  if (duplicateIdCount) {
    findings.push({ code: "duplicate-ids", count: duplicateIdCount,
      message: `${duplicateIdCount} custom HTML ID value(s) are duplicated; IDs should be unique for reliable links and labels.` });
  }

  const headingLevels = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/gi)]
    .map(match => Number(match[1]));
  const skippedHeadingLevels = headingLevels.some((level, index) =>
    index > 0 && level > headingLevels[index - 1] + 1
  );
  if (skippedHeadingLevels) {
    findings.push({ code: "heading-order", count: 1,
      message: "Custom HTML heading levels skip a level; use a logical heading hierarchy for screen-reader navigation." });
  }
  const customH1Count = headingLevels.filter(level => level === 1).length;
  if (customH1Count > 1) {
    findings.push({ code: "multiple-h1", count: customH1Count,
      message: `Custom HTML contains ${customH1Count} H1 headings; use one clear primary page heading.` });
  }

  const untitledFrames = [...html.matchAll(/<iframe\b([^>]*)>/gi)]
    .filter(match => !/\btitle\s*=\s*(["'])\s*\S[\s\S]*?\1/i.test(match[1])).length;
  if (untitledFrames) {
    findings.push({ code: "untitled-frames", count: untitledFrames,
      message: `${untitledFrames} custom HTML iframe(s) are missing a descriptive title.` });
  }

  return findings;
}
