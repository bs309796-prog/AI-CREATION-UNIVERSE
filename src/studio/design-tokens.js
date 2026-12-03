const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const COLOR_KEYS = ["background", "surface", "text", "accent"];

function boundedNumber(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

/**
 * Normalize the website's semantic design tokens.
 * Existing theme fields remain the compatibility source for projects created
 * before designTokens existed; explicit token values take precedence.
 */
export function normalizeWebsiteDesignTokens(value = {}, legacyTheme = {}) {
  const defaults = {
    background: "#ffffff",
    surface: "#f3f4f6",
    text: "#172033",
    accent: "#6c5ce7"
  };
  const colors = {};
  for (const key of COLOR_KEYS) {
    const candidate = value?.colors?.[key];
    const legacy = legacyTheme?.[key];
    colors[key] = HEX_COLOR.test(String(candidate || ""))
      ? candidate
      : HEX_COLOR.test(String(legacy || ""))
        ? legacy
        : defaults[key];
  }
  return {
    version: 1,
    colors,
    spacing: {
      section: boundedNumber(value?.spacing?.section ?? legacyTheme?.sectionSpacing, 65, 32, 100)
    },
    radius: {
      card: boundedNumber(value?.radius?.card, 12, 0, 40)
    },
    typography: {
      bodySize: boundedNumber(value?.typography?.bodySize ?? legacyTheme?.bodyFontSize, 18, 14, 22)
    }
  };
}

export function resolveDesignTokenColor(tokenName, tokens, fallback = "") {
  if (!COLOR_KEYS.includes(tokenName)) return fallback;
  const value = tokens?.colors?.[tokenName];
  return HEX_COLOR.test(String(value || "")) ? value : fallback;
}
