export const WEBSITE_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "en-IN", label: "English (India)" },
  { value: "hi", label: "Hindi" },
  { value: "hi-IN", label: "Hindi (India)" },
  { value: "bn-IN", label: "Bengali" },
  { value: "ta-IN", label: "Tamil" },
  { value: "te-IN", label: "Telugu" },
  { value: "ur", label: "Urdu" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "pt-BR", label: "Portuguese (Brazil)" },
  { value: "ar", label: "Arabic" },
  { value: "id", label: "Indonesian" },
  { value: "ja", label: "Japanese" },
  { value: "zh-CN", label: "Chinese (Simplified)" }
];

const LANGUAGE_CODES = new Set(WEBSITE_LANGUAGES.map(language => language.value));

export function normalizeWebsiteLanguage(value, fallback = "en") {
  if (LANGUAGE_CODES.has(value)) return value;
  return LANGUAGE_CODES.has(fallback) ? fallback : "en";
}
