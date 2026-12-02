const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const TEXT_ALIGNMENTS = new Set(["left", "center", "right"]);
const SHADOW_STYLES = new Set(["none", "soft", "lifted"]);

export function normalizeSectionDesign(section = {}) {
  const rawPadding = Number(section.paddingY);
  const paddingY = Number.isFinite(rawPadding)
    ? Math.min(160, Math.max(24, Math.round(rawPadding)))
    : 65;
  const rawRadius = Number(section.cornerRadius);
  const cornerRadius = Number.isFinite(rawRadius)
    ? Math.min(40, Math.max(0, Math.round(rawRadius)))
    : 0;

  return {
    backgroundColor: typeof section.backgroundColor === "string" && HEX_COLOR.test(section.backgroundColor)
      ? section.backgroundColor
      : "",
    textColor: typeof section.textColor === "string" && HEX_COLOR.test(section.textColor)
      ? section.textColor
      : "",
    textAlign: TEXT_ALIGNMENTS.has(section.textAlign) ? section.textAlign : "center",
    paddingY,
    cornerRadius,
    shadow: SHADOW_STYLES.has(section.shadow) ? section.shadow : "none"
  };
}
