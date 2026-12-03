const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const TEXT_ALIGNMENTS = new Set(["left", "center", "right"]);
const SHADOW_STYLES = new Set(["none", "soft", "lifted"]);
const HERO_POSITIONS = new Set(["center", "center top", "center bottom", "left center", "right center", "left top", "right top", "left bottom", "right bottom"]);

export function normalizeSectionDesign(section = {}, designTokens = null) {
  const rawPadding = Number(section.paddingY);
  const paddingY = Number.isFinite(rawPadding)
    ? Math.min(160, Math.max(24, Math.round(rawPadding)))
    : 65;
  const rawRadius = Number(section.cornerRadius);
  const cornerRadius = Number.isFinite(rawRadius)
    ? Math.min(40, Math.max(0, Math.round(rawRadius)))
    : 0;
  const rawOverlay = Number(section.heroOverlayOpacity);
  const heroOverlayOpacity = Number.isFinite(rawOverlay)
    ? Math.min(90, Math.max(0, Math.round(rawOverlay)))
    : 62;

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
    shadow: SHADOW_STYLES.has(section.shadow) ? section.shadow : "none",
    heroOverlayOpacity,
    heroBackgroundPosition: HERO_POSITIONS.has(section.heroBackgroundPosition) ? section.heroBackgroundPosition : "center"
  };
}
