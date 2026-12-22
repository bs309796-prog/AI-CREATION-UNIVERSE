/**
 * Lightweight accessibility checks for user-supplied HTML.
 * This is a publish-time heuristic, not a substitute for browser or assistive-technology testing.
 */
export function auditCustomHtmlAccessibility(source = "") {
  const html = typeof source === "string" ? source : "";
  const findings = [];
  const getAttributeValue = (attributes, name) => {
    const match = String(attributes).match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
    return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
  };
  const getTextContent = value => String(value)
    .replace(/<img\b([^>]*)>/gi, (_match, attrs) => {
      const alt = getAttributeValue(attrs, "alt");
      return alt?.trim() || "";
    })
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;?|&(?:nonbreakingspace|ensp|emsp|emsp13|emsp14|thinsp|hairsp|verythinspace|mediumspace|thickspace|numsp|puncsp|tab|newline|zerowidthspace|negativeverythinspace|negativethinspace|negativemediumspace|negativethickspace|nobreak|zwnj|zwj|lrm|rlm|lre|rle|lro|rlo|pdf);|&#(?:0*9|0*10|0*13|0*32|0*8203|0*8204|0*8205|0*8206|0*8207|0*8234|0*8235|0*8236|0*8237|0*8238|0*8288|0*8289|0*8290|0*8291|0*8292|0*8293|0*8294|0*8295|0*8296|0*8297|0*65279|x0*200b|x0*200c|x0*200d|x0*200e|x0*200f|x0*202a|x0*202b|x0*202c|x0*202d|x0*202e|x0*2060|x0*2061|x0*2062|x0*2063|x0*2064|x0*2066|x0*2067|x0*2068|x0*2069|x0*feff|x0*a|x0*d|x0*20);?/gi, " ")
    .replace(/&(?:amp|lt|gt|quot|apos);/gi, "x")
    .trim();
  const referencedTextById = new Map();
  for (const match of html.matchAll(/<([a-z][\w:-]*)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
    const id = getAttributeValue(match[2], "id")?.trim();
    if (id && !referencedTextById.has(id)) referencedTextById.set(id, getTextContent(match[3]));
  }
  for (const match of html.matchAll(/<([a-z][\w:-]*)\b([^>]*)\/?\s*>/gi)) {
    const id = getAttributeValue(match[2], "id")?.trim();
    if (id && !referencedTextById.has(id)) {
      const accessibleText = ["aria-label", "alt", "title"]
        .map(name => getAttributeValue(match[2], name) || "")
        .filter(Boolean)
        .join(" ");
      referencedTextById.set(id, getTextContent(accessibleText));
    }
  }
  const hasAccessibleName = (attributes = "", innerHTML = "") => {
    const ariaLabel = getAttributeValue(attributes, "aria-label");
    if (ariaLabel && getTextContent(ariaLabel)) return true;
    const labelledBy = getAttributeValue(attributes, "aria-labelledby");
    if (labelledBy) {
      const referencedText = labelledBy.trim().split(/\s+/)
        .map(id => referencedTextById.get(id) || "")
        .filter(Boolean)
        .join(" ")
        .trim();
      if (referencedText) return true;
    }
    const title = getAttributeValue(attributes, "title");
    if (title && getTextContent(title)) return true;
    return Boolean(getTextContent(innerHTML));
  };

  const imagesWithoutAlt = [...html.matchAll(/<img\b([^>]*)>/gi)]
    .filter(match => {
      const value = getAttributeValue(match[1], "alt");
      if (value === null) return true;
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

  const interactiveRoles = new Set(["button", "link", "checkbox", "radio", "switch", "tab", "textbox", "combobox", "listbox", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "scrollbar", "slider", "spinbutton", "searchbox", "treeitem"]);
  const unnamedCustomRoleControls = [...html.matchAll(/<([a-z][\w:-]*)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)]
    .filter(match => {
      const tag = match[1].toLowerCase();
      if (["a", "button", "input", "select", "textarea"].includes(tag)) return false;
      const role = getAttributeValue(match[2], "role")?.trim().toLowerCase();
      return Boolean(role && interactiveRoles.has(role) && !hasAccessibleName(match[2], match[3]));
    }).length;
  if (unnamedCustomRoleControls) {
    findings.push({ code: "unnamed-custom-role-controls", count: unnamedCustomRoleControls,
      message: `${unnamedCustomRoleControls} custom interactive element(s) with ARIA roles have no discernible text or accessible label.` });
  }

  const labels = [...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label\s*>/gi)];
  const meaningfulLabels = labels.filter(match => Boolean(getTextContent(match[2])));
  const labelledIds = new Set(meaningfulLabels
    .map(match => getAttributeValue(match[1], "for"))
    .filter(Boolean));
  const labelRanges = meaningfulLabels.map(label => [label.index, label.index + label[0].length]);
  const unlabeledControls = [...html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)]
    .filter(match => {
      const attrs = match[2] || "";
      const inputType = getAttributeValue(attrs, "type")?.toLowerCase();
      if (inputType === "hidden") return false;
      if (hasAccessibleName(attrs, "")) return false;

      if (inputType === "image") {
        const alt = getAttributeValue(attrs, "alt");
        if (alt && getTextContent(alt)) return false;
      }
      if (["button", "submit", "reset"].includes(inputType)) {
        const value = getAttributeValue(attrs, "value");
        if (value && getTextContent(value)) return false;
      }
      const id = getAttributeValue(attrs, "id");
      const explicitlyLabelled = Boolean(id && labelledIds.has(id));
      const wrappedByLabel = labelRanges.some(([start, finish]) => match.index > start && match.index < finish);
      return !(explicitlyLabelled || wrappedByLabel);
    }).length;
  if (unlabeledControls) {
    findings.push({ code: "unlabeled-controls", count: unlabeledControls,
      message: `${unlabeledControls} custom HTML form control(s) have no associated label or accessible name.` });
  }

  const idCounts = new Map();
  for (const match of html.matchAll(/<([a-z][\w:-]*)\b([^>]*)>/gi)) {
    const id = getAttributeValue(match[2], "id")?.trim();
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
    .filter(match => {
      const title = getAttributeValue(match[1], "title");
      return !title || !getTextContent(title);
    }).length;
  if (untitledFrames) {
    findings.push({ code: "untitled-frames", count: untitledFrames,
      message: `${untitledFrames} custom HTML iframe(s) are missing a descriptive title.` });
  }

  return findings;
}


export function findSectionsMissingImageAltText(pages) {
  const findings = [];
  for (const page of (Array.isArray(pages) ? pages : [])) {
    for (const section of (Array.isArray(page?.sections) ? page.sections : [])) {
      // Hero artwork is a decorative CSS background; section content images
      // need explicit descriptive alt text to be meaningful to screen readers.
      if (section?.image && section.type !== "hero" && !String(section.imageAlt || "").trim()) {
        findings.push({
          pageId: String(page?.id || ""),
          sectionId: String(section?.id || ""),
          location: String(section?.title || page?.title || "Section")
        });
      }
    }
  }
  return findings;
}
