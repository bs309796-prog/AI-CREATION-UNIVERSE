import { getPlatformUser } from "./_platform-auth.js";
import { createAIProviderRequest, resolveAIProviderConfig } from "./_ai-provider-contract.js";

import { consumeGenerationQuota, refundGenerationCredit } from "./_generation-quota.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";
import { normalizeWebsiteLanguage } from "../../src/studio/website-language.js";

const SECTION_TYPES = [
  "hero", "about", "features", "services", "gallery",
  "testimonials", "pricing", "faq", "stats", "team",
  "products", "blog", "contact", "form", "login", "register", "cta", "image", "footer"
];

function jsonError(message, status = 500, details, headers = {}) {
  return Response.json(
    { success: false, error: message, ...(details ? { details } : {}) },
    { status, headers }
  );
}

function cleanText(value, fallback = "", max = 3000) {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, max);
}

async function readRequestBody(request, maxBytes = 64 * 1024) {
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { error: "Request is too large. Please keep your website idea under 5,000 characters.", status: 413 };
  }

  const reader = request.body?.getReader();
  if (!reader) return { error: "Request body must be valid JSON.", status: 400 };
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { error: "Request is too large. Please keep your website idea under 5,000 characters.", status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "Request body must be valid JSON.", status: 400 };
  }

  try {
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { error: "Request body must be valid UTF-8 JSON.", status: 400 };
  }
}

function safeWebsiteLink(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  const candidate = cleanText(value, "", 2048);
  if (!candidate || candidate.includes(String.fromCharCode(92)) ||
      /[\u0000-\u001f\u007f]/.test(candidate) || candidate.startsWith("//")) return "";
  if (/^#[A-Za-z][A-Za-z0-9_.:-]*$/.test(candidate)) return candidate;

  if (candidate.startsWith("./")) {
    const path = candidate.slice(2);
    const segments = path.split("/");
    if (/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(path) &&
        segments.every(segment => segment && segment !== "." && segment !== "..")) return candidate;
    return "";
  }
  if (/^mailto:/i.test(candidate)) {
    return /^mailto:[^\s@]+@[^\s@]+[.][^\s@]+$/i.test(candidate) ? candidate : "";
  }
  if (/^tel:/i.test(candidate)) {
    return /^tel:\+?[0-9(). -]{5,30}$/i.test(candidate) ? candidate : "";
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function safeImageUrl(value) {
  if (typeof value !== "string" || value.length > 1500) return "";
  const candidate = cleanText(value, "", 1500);
  if (!candidate) return "";
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function validColor(value, fallback) {
  return typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value)
    ? value
    : fallback;
}

function validFont(value, customFontNames = [], fallback = "Arial, sans-serif") {
  const allowed = [
    "Arial, sans-serif",
    "Georgia, serif",
    "'Trebuchet MS', sans-serif",
    "Verdana, sans-serif"
  ];
  if (allowed.includes(value)) return value;
  const customMatch = customFontNames.some(name => value === `"${name}", sans-serif`);
  return customMatch ? value : fallback;
}

function parseAIJSON(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("AI returned an empty response.");
  }

  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "");
  cleaned = cleaned.replace(/\s*```$/, "");

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) {
      throw new Error("AI response was not valid JSON.");
    }
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

function slugify(value) {
  return String(value || "page")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "page";
}

function safeRevisionId(value, usedIds) {
  const candidate = typeof value === "string" ? value.trim() : "";
  let id = /^[A-Za-z0-9_-]{1,80}$/.test(candidate) && !usedIds.has(candidate)
    ? candidate
    : crypto.randomUUID();
  while (usedIds.has(id)) id = crypto.randomUUID();
  usedIds.add(id);
  return id;
}

function buildWebsiteSchema(data, preserveIds = false, customFontNames = [], revisionDefaults = null) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("AI returned an invalid website structure.");
  }

  const baseTheme = {
    background: "#ffffff",
    surface: "#f3f4f6",
    text: "#172033",
    accent: "#6c5ce7",
    font: "Arial, sans-serif"
  };
  const defaultTheme = preserveIds && revisionDefaults?.theme
    ? { ...baseTheme, ...revisionDefaults.theme }
    : baseTheme;
  const defaultSeo = preserveIds && revisionDefaults?.seo ? revisionDefaults.seo : {};
  const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);

  const rawPages = Array.isArray(data.pages)
    ? data.pages.filter(page => page && typeof page === "object" && !Array.isArray(page))
    : [];
  const usedSlugs = new Set();
  const usedRevisionIds = new Set();

  const pages = rawPages.slice(0, 8).map((page, pageIndex) => {
    const previousPage = preserveIds
      ? revisionDefaults?.pages?.find(previous =>
          (page.id && previous.id === page.id) || (page.slug && previous.slug === page.slug)
        ) || revisionDefaults?.pages?.[pageIndex] || {}
      : {};
    const rawSections = Array.isArray(page.sections)
      ? page.sections.filter(section => section && typeof section === "object" && !Array.isArray(section))
      : (preserveIds && Array.isArray(previousPage.sections) ? previousPage.sections : []);

    const sections = rawSections.slice(0, 20).map((section, sectionIndex) => {
      const previousSection = preserveIds
        ? previousPage.sections?.find(previous => section.id && previous.id === section.id) ||
          previousPage.sections?.find(previous =>
            section.title &&
            previous.type === section.type &&
            String(previous.title || "").trim().toLowerCase() === String(section.title || "").trim().toLowerCase()
          ) ||
          previousPage.sections?.[sectionIndex] ||
          {}
        : {};
      const type = SECTION_TYPES.includes(section.type)
        ? section.type
        : (preserveIds && previousSection.type ? previousSection.type : "about");
      const normalizedSection = preserveIds ? { ...previousSection } : {};

      normalizedSection.id = preserveIds
        ? safeRevisionId(section.id || previousSection.id, usedRevisionIds)
        : crypto.randomUUID();
      normalizedSection.type = type;

      if (!preserveIds || hasOwn(section, "title")) {
        normalizedSection.title = cleanText(section.title, previousSection.title || "Section", 150);
      } else if (!normalizedSection.title) {
        normalizedSection.title = "Section";
      }
      if (!preserveIds || hasOwn(section, "subtitle")) {
        normalizedSection.subtitle = cleanText(section.subtitle, previousSection.subtitle || "", 500);
      }
      if (!preserveIds || hasOwn(section, "content")) {
        normalizedSection.content = cleanText(section.content, previousSection.content || "", 3000);
      }
      if (!preserveIds || hasOwn(section, "buttonText")) {
        normalizedSection.buttonText = cleanText(section.buttonText, previousSection.buttonText || "", 80);
      }
      if (!preserveIds || hasOwn(section, "buttonUrl")) {
        const safeLink = safeWebsiteLink(section.buttonUrl);
        normalizedSection.buttonUrl = safeLink ||
          (section.buttonUrl === "" ? "" : (previousSection.buttonUrl || ""));
      }
      if (!preserveIds || hasOwn(section, "image")) {
        normalizedSection.image = safeImageUrl(section.image) || (previousSection.image || "");
      }
      if (!preserveIds || hasOwn(section, "iconImage")) {
        normalizedSection.iconImage = safeImageUrl(section.iconImage) || (previousSection.iconImage || "");
      }
      if (!preserveIds || hasOwn(section, "heroBackgroundImage")) {
        normalizedSection.heroBackgroundImage = safeImageUrl(section.heroBackgroundImage) || (previousSection.heroBackgroundImage || "");
      }
      if (!preserveIds || hasOwn(section, "items")) {
        normalizedSection.items = Array.isArray(section.items)
          ? section.items.slice(0, 12)
              .filter(item => typeof item === "string" || typeof item === "number")
              .map(item => cleanText(String(item), "", 300))
          : [];
      } else if (!Array.isArray(normalizedSection.items)) {
        normalizedSection.items = [];
      }

      if (preserveIds) {
        if (hasOwn(section, "imageAlt")) normalizedSection.imageAlt = cleanText(section.imageAlt, "", 300);
        if (hasOwn(section, "cornerRadius") && Number.isFinite(Number(section.cornerRadius))) {
          normalizedSection.cornerRadius = Math.min(40, Math.max(0, Math.round(Number(section.cornerRadius))));
        }
        if (hasOwn(section, "shadow") && ["none", "soft", "lifted"].includes(section.shadow)) {
          normalizedSection.shadow = section.shadow;
        }
        if (hasOwn(section, "heroOverlayOpacity") && Number.isFinite(Number(section.heroOverlayOpacity))) {
          normalizedSection.heroOverlayOpacity = Math.min(90, Math.max(0, Math.round(Number(section.heroOverlayOpacity))));
        }
        if (hasOwn(section, "heroBackgroundPosition") && ["center", "center top", "center bottom", "left center", "right center", "left top", "right top", "left bottom", "right bottom"].includes(section.heroBackgroundPosition)) {
          normalizedSection.heroBackgroundPosition = section.heroBackgroundPosition;
        }
        if (hasOwn(section, "removeImage")) normalizedSection.removeImage = section.removeImage === true;
        if (hasOwn(section, "removeHeroBackgroundImage")) normalizedSection.removeHeroBackgroundImage = section.removeHeroBackgroundImage === true;
        if (hasOwn(section, "removeIconImage")) normalizedSection.removeIconImage = section.removeIconImage === true;
        if (hasOwn(section, "backgroundColor") && /^#[0-9a-fA-F]{6}$/.test(String(section.backgroundColor || ""))) {
          normalizedSection.backgroundColor = section.backgroundColor;
        }
        if (hasOwn(section, "textColor") && /^#[0-9a-fA-F]{6}$/.test(String(section.textColor || ""))) {
          normalizedSection.textColor = section.textColor;
        }
        if (hasOwn(section, "textAlign") && ["left", "center", "right"].includes(section.textAlign)) {
          normalizedSection.textAlign = section.textAlign;
        }
        if (hasOwn(section, "paddingY") && section.paddingY !== null && section.paddingY !== "" && Number.isFinite(Number(section.paddingY))) {
          const paddingY = Number(section.paddingY);
          normalizedSection.paddingY = Math.min(160, Math.max(24, Math.round(paddingY)));
        }
      }

      return normalizedSection;
    });

    const title = cleanText(page.title, previousPage.title || `Page ${pageIndex + 1}`, 100);
    let slug = preserveIds
      ? slugify(page.slug || previousPage.slug || title)
      : (pageIndex === 0 ? "index" : slugify(page.slug || title));
    if (!preserveIds && pageIndex > 0 && slug === "index") slug = "page";
    const baseSlug = slug;
    let suffix = 2;
    while (usedSlugs.has(slug)) slug = baseSlug + "-" + suffix++;
    usedSlugs.add(slug);

    const normalizedPage = {
      id: preserveIds ? safeRevisionId(page.id || previousPage.id, usedRevisionIds) : crypto.randomUUID(),
      title,
      slug,
      sections
    };
    if (hasOwn(page, "seoTitle")) {
      normalizedPage.seoTitle = cleanText(page.seoTitle, "", 150);
    } else if (preserveIds && previousPage.seoTitle) {
      normalizedPage.seoTitle = cleanText(previousPage.seoTitle, "", 150);
    }
    if (hasOwn(page, "seoDescription")) {
      normalizedPage.seoDescription = cleanText(page.seoDescription, "", 300);
    } else if (preserveIds && previousPage.seoDescription) {
      normalizedPage.seoDescription = cleanText(previousPage.seoDescription, "", 300);
    }
    if (preserveIds) {
      normalizedPage.socialImageUrl = hasOwn(page, "socialImageUrl")
        ? safeImageUrl(page.socialImageUrl)
        : safeImageUrl(previousPage.socialImageUrl);
      normalizedPage.noIndex = hasOwn(page, "noIndex")
        ? page.noIndex === true
        : previousPage.noIndex === true;
    }
    return normalizedPage;
  });

  if (!pages.length) {
    throw new Error("AI did not create any website pages.");
  }
  if (!preserveIds && pages.every(page => page.sections.length === 0)) {
    throw new Error("AI did not create any usable website sections.");
  }

  const theme = data.theme && typeof data.theme === "object" && !Array.isArray(data.theme)
    ? data.theme
    : {};
  const seo = data.seo && typeof data.seo === "object" && !Array.isArray(data.seo)
    ? data.seo
    : {};

  return {
    name: cleanText(data.name, preserveIds ? (revisionDefaults?.name || "My Website") : "My Website", 100),
    theme: {
      background: validColor(theme.background, defaultTheme.background),
      surface: validColor(theme.surface, defaultTheme.surface),
      text: validColor(theme.text, defaultTheme.text),
      accent: validColor(theme.accent, defaultTheme.accent),
      font: validFont(theme.font, preserveIds ? customFontNames : [], defaultTheme.font)
    },
    seo: {
      title: cleanText(seo.title, defaultSeo.title || data.name || "My Website", 150),
      description: cleanText(seo.description, defaultSeo.description || "", 300),
      ...(preserveIds ? {
        faviconUrl: hasOwn(seo, "faviconUrl") ? safeImageUrl(seo.faviconUrl) : safeImageUrl(defaultSeo.faviconUrl),
        language: normalizeWebsiteLanguage(hasOwn(seo, "language") ? seo.language : defaultSeo.language)
      } : { language: "en" })
    },
    pages
  };
}

const GEMINI_MAX_RETRIES = 2;
const GEMINI_RETRY_DELAYS_MS = [250, 750];
const GEMINI_RETRYABLE_STATUSES = new Set([500, 502, 503, 504]);

function createProviderHttpError(response, result, apiKey, retries) {
  const providerMessage = cleanText(result?.error?.message, "", 300);
  const safeMessage = providerMessage && apiKey
    ? providerMessage.split(apiKey).join("[redacted]")
    : providerMessage;
  const error = new Error(safeMessage || `AI provider request failed (${response.status}).`);
  error.providerStatus = response.status;
  error.retryAfter = cleanText(response.headers.get("Retry-After"), "", 32);
  error.retryCount = retries;
  error.retryable = GEMINI_RETRYABLE_STATUSES.has(response.status);
  return error;
}

function waitForProviderRetry(delayMs, signal) {
  if (signal?.aborted) return Promise.reject(Object.assign(new Error("Generation cancelled by client."), { name: "AbortError" }));
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal?.removeEventListener("abort", abort);
      resolve();
    };
    const timer = setTimeout(finish, delayMs);
    const abort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      reject(Object.assign(new Error("Generation cancelled by client."), { name: "AbortError" }));
    };
    signal?.addEventListener("abort", abort, { once: true });
  });
}

function safeTokenCount(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000_000 ? value : null;
}

function configuredTokenRate(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 && rate <= 1_000_000
    ? rate
    : null;
}

function buildProviderCostTelemetry(usageMetadata, env = {}) {
  const inputTokens = safeTokenCount(usageMetadata?.promptTokenCount);
  const candidateTokens = safeTokenCount(usageMetadata?.candidatesTokenCount);
  const thoughtsTokens = safeTokenCount(usageMetadata?.thoughtsTokenCount) ?? 0;
  const outputTokens = candidateTokens === null ? null : candidateTokens + thoughtsTokens;
  const totalTokens = safeTokenCount(usageMetadata?.totalTokenCount);
  const cachedInputTokens = safeTokenCount(usageMetadata?.cachedContentTokenCount);
  const inputRate = configuredTokenRate(env.GEMINI_INPUT_USD_PER_MILLION_TOKENS);
  const outputRate = configuredTokenRate(env.GEMINI_OUTPUT_USD_PER_MILLION_TOKENS);
  const pricingConfigured = inputRate !== null && outputRate !== null;
  const tokensAvailable = inputTokens !== null && outputTokens !== null;
  const estimatedCostUsd = pricingConfigured && tokensAvailable
    ? Number(((inputTokens * inputRate + outputTokens * outputRate) / 1_000_000).toFixed(8))
    : null;

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    cachedInputTokens,
    thoughtsTokens: safeTokenCount(usageMetadata?.thoughtsTokenCount),
    estimatedCostUsd,
    costEstimateStatus: !tokensAvailable
      ? "token_usage_unavailable"
      : pricingConfigured
        ? "estimated_from_configured_rates"
        : "pricing_not_configured"
  };
}

async function callGemini(apiKey, providerRequest) {
  const { model, prompt, maxOutputTokens, signal: requestSignal } = providerRequest;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let retries = 0;

  while (true) {
    if (requestSignal?.aborted) {
      throw Object.assign(new Error("Generation cancelled by client."), { name: "AbortError" });
    }
    const controller = new AbortController();
    let timedOut = false;
    const abortFromRequest = () => controller.abort();
    requestSignal?.addEventListener("abort", abortFromRequest, { once: true });
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 45000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: providerRequest.responseFormat === "json" ? "application/json" : "text/plain",
            maxOutputTokens
          }
        })
      });

      let result;
      try {
        result = await response.json();
      } catch {
        if (requestSignal?.aborted) {
          throw Object.assign(new Error("Generation cancelled by client."), { name: "AbortError" });
        }
        throw new Error("AI provider returned an invalid response. Please try again.");
      }

      if (!response.ok) {
        const error = createProviderHttpError(response, result, apiKey, retries);
        if (error.retryable && retries < GEMINI_MAX_RETRIES) {
          const delay = GEMINI_RETRY_DELAYS_MS[retries];
          retries += 1;
          await waitForProviderRetry(delay, requestSignal);
          continue;
        }
        error.retryCount = retries;
        throw error;
      }

      const text = result?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("");
      if (!text) {
        const reason = result?.candidates?.[0]?.finishReason;
        throw new Error(reason
          ? `AI did not return usable content. Finish reason: ${reason}`
          : "AI provider returned an empty response.");
      }
      return { data: parseAIJSON(text), retries, usageMetadata: result?.usageMetadata || null };
    } catch (error) {
      if (timedOut) throw new Error("AI request timed out after 45 seconds. Please try again.");
      if (requestSignal?.aborted || error?.name === "AbortError") {
        throw Object.assign(new Error("Generation cancelled by client."), { name: "AbortError" });
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
      requestSignal?.removeEventListener("abort", abortFromRequest);
    }
  }
}

async function callAIProvider({ providerConfig, prompt, maxOutputTokens, signal }) {
  const providerRequest = createAIProviderRequest({
    prompt,
    model: providerConfig.model,
    maxOutputTokens,
    signal
  });
  switch (providerConfig.provider) {
    case "gemini": {
      const result = await callGemini(providerConfig.apiKey, providerRequest);
      return {
        data: result.data,
        usageMetadata: result.usageMetadata,
        health: {
          provider: providerConfig.provider,
          model: providerConfig.model,
          status: "healthy",
          retries: result.retries
        }
      };
    }
    default:
      throw new Error(`Website AI provider "${providerConfig.provider}" is not implemented yet.`);
  }
}

function buildFullWebsitePrompt(userIdea) {
  return `
You are a professional full-stack website designer and website content creator.

Create a complete, polished, modern, responsive website based on this user idea:

${userIdea}

Return ONLY valid JSON. Do not use Markdown or code fences.

Required JSON structure:
{
  "name": "Website name",
  "theme": {
    "background": "#ffffff",
    "surface": "#f3f4f6",
    "text": "#172033",
    "accent": "#6c5ce7",
    "font": "Arial, sans-serif"
  },
  "seo": {
    "title": "SEO page title",
    "description": "SEO description"
  },
  "pages": [
    {
      "title": "Home",
      "slug": "index",
      "seoTitle": "Unique page SEO title",
      "seoDescription": "Unique page SEO description",
      "sections": [
        {
          "type": "hero",
          "title": "Main heading",
          "subtitle": "Supporting text",
          "content": "",
          "buttonText": "Get Started",
          "buttonUrl": "#contact",
          "image": "",
          "iconImage": "",
          "heroBackgroundImage": "",
          "items": []
        }
      ]
    }
  ]
}

RULES:
1. Create between 1 and 5 useful pages. Never exceed 8.
2. First page must be Home with slug "index".
3. Other pages must have unique, simple URL slugs.
4. Each page should have meaningful sections, normally 3 to 8.
5. Use only these section types:
   hero, about, features, services, gallery, testimonials,
   pricing, faq, stats, team, products, blog, contact, form, login, register, cta, image, footer.
6. Login and register sections must use the dedicated login/register types. They are Supabase Auth forms and require the website owner to configure a Supabase project URL and public publishable/anon key in the editor. Do not invent credentials or add private API keys.
7. Every section must include type, title, subtitle, content,
   buttonText, buttonUrl, image, iconImage, heroBackgroundImage and items. Unused values can be empty.
   Use iconImage only for a valid HTTPS icon image URL; otherwise return an empty string.
   Use #contact for a contact call-to-action, ./page-slug.html for another page,
   or a valid HTTPS, mailto: or tel: URL. Never use javascript: or data: links.
   Use image fields only for valid HTTPS image URLs; otherwise return empty strings.
8. For features, services, gallery, testimonials, pricing,
   faq, stats, team, products and blog, provide useful items as an array of strings. For products, include product name, price and a short description in each item. For blog, include an article title and short summary.
9. Do not invent real customer reviews, business addresses,
   phone numbers, certifications or company claims.
10. Use attractive, readable color combinations.
11. Write all website text in the language requested by the user.
    If no language is specified, use clear English.
12. Keep the global SEO title to about 60 characters or fewer and its description to about 50–160 characters. Give every page a unique seoTitle (about 60 characters or fewer) and seoDescription (about 50–160 characters), accurately matching that page's content. Do not repeat the same metadata across pages.
13. Do not return HTML, JavaScript, CSS, explanations or extra text.
14. Make the content specific to the user's idea, not generic filler.
`;
}

function buildWebsiteRevisionPrompt(userIdea, currentWebsite) {
  return `
You are editing an existing website inside a professional visual website builder.

USER'S REQUESTED CHANGE:
${userIdea}

CURRENT WEBSITE (authoritative source to modify):
${JSON.stringify(currentWebsite)}

Return ONLY a complete valid JSON website object with the same schema used for full website generation:
{
  "name": "Website name",
  "theme": {
    "background": "#ffffff",
    "surface": "#f3f4f6",
    "text": "#172033",
    "accent": "#6c5ce7",
    "font": "Arial, sans-serif"
  },
  "seo": { "title": "SEO title", "description": "SEO description", "faviconUrl": "https://example.com/favicon.png", "language": "en-IN" },
  "pages": [
    {
      "id": "preserve-existing-page-id",
      "title": "Page title",
      "slug": "index",
      "seoTitle": "Page SEO title",
      "seoDescription": "Page SEO description",
      "socialImageUrl": "https://example.com/social-preview.jpg",
      "noIndex": false,
      "sections": [
        {
          "id": "preserve-existing-section-id",
          "type": "hero",
          "title": "Heading",
          "subtitle": "",
          "content": "",
          "buttonText": "",
          "buttonUrl": "",
          "image": "",
          "iconImage": "",
          "heroBackgroundImage": "",
          "imageAlt": "",
          "removeImage": false,
          "removeHeroBackgroundImage": false,
          "removeIconImage": false,
          "backgroundColor": "#ffffff",
          "textColor": "#172033",
          "textAlign": "center",
          "paddingY": 65,
          "cornerRadius": 0,
          "shadow": "none",
          "heroOverlayOpacity": 62,
          "heroBackgroundPosition": "center",
          "items": []
        }
      ]
    }
  ]
}

EDITING RULES:
1. Apply the requested changes to the existing website; do not start over or replace unrelated content.
2. Preserve every existing page ID and section ID exactly. Give only newly created pages or sections new unique IDs. These IDs are required to keep editor settings attached to the correct content after insertions, deletions and reordering.
3. Preserve the current theme.font value exactly unless the user explicitly asks to change the font. If it uses a font listed in customFontNames, keep that exact custom font family string.
4. Preserve every page, section, text, URL, theme choice and structure unless the user's request explicitly asks to change, remove, add or redesign it.
5. Keep all unchanged page slugs unique and preserve the homepage slug as "index".
6. If the user asks to add a page or section, retain all existing ones and add only the requested content. Never exceed 8 pages or 20 sections per page.
7. If the user asks to change the design, update theme and relevant section content while preserving the website's purpose and information.
8. Preserve all existing safe HTTPS image URLs exactly when they are unchanged. If the user explicitly asks to remove an image, set removeImage or removeHeroBackgroundImage to true for the relevant field. Preserve locally uploaded assets when their hasLocal* flags are true unless the user explicitly asks to remove them. Never invent image URLs, credentials, real testimonials, addresses, phone numbers or certifications.
9. Keep all website text in the language already used unless the user requests a language change.
10. Preserve existing iconImage URLs unless the user explicitly asks to replace or remove an icon. Set removeIconImage to true only when the user explicitly requests removal. Never invent image or icon URLs.
11. Use only supported section types: hero, about, features, services, gallery, testimonials, pricing, faq, stats, team, contact, form, login, register, cta, image, footer. Login/register sections must use Supabase Auth and must not contain credentials.
12. Preserve every existing section design value (background/text colors, alignment, spacing, radius, shadow, hero overlay opacity and hero image position) unless the user explicitly requests a visual change.
13. Preserve the website favicon URL, selected website language, and each page social share image URL unless the user explicitly requests changing them.
14. Preserve the existing page search-indexing preference unless the user explicitly requests changing it.
15. Return the entire revised website, not a patch, explanation, HTML, Markdown or code fence. Use meaningful, specific content and valid six-digit hex colors.
`;
}


function buildSelectionRevisionPrompt(userIdea, revisionSource, selectionTarget) {
  const isSection = selectionTarget.scope === "section";
  const selectedContext = isSection
    ? {
        page: {
          title: selectionTarget.page.title,
          slug: selectionTarget.page.slug
        },
        section: selectionTarget.section
      }
    : { page: selectionTarget.page };

  return `
You are editing only one selected target inside an existing visual website builder.

USER REQUEST:
${userIdea}

SCOPE:
${selectionTarget.scope === "section" ? "Only the selected section" : "Only the selected page"}.

SITE DESIGN CONTEXT:
${JSON.stringify({ theme: revisionSource.theme, seo: revisionSource.seo })}

SELECTED CURRENT CONTENT:
${JSON.stringify(selectedContext)}

Return ONLY a valid JSON object with exactly one top-level key:
- For section scope: {"section": { ...the updated selected section... }}
- For page scope: {"page": { ...the updated selected page... }}

RULES:
1. Edit only the selected target. Do not return or rewrite unrelated pages or sections.
2. Preserve the selected page ID, section ID, slug and all existing settings unless the user's request explicitly changes them.
3. Omit fields that do not need to change. The server merges omitted fields from the existing selected target.
4. Do not include Website ID, Owner Key, published URL, custom domain, account identity, provider credentials or hosting identity.
5. Keep URLs safe and use only HTTPS for remote images. Do not invent tracking pixels or external scripts.
6. Do not return Markdown, code fences, commentary or multiple alternatives.
`;
}

function buildQualityReviewPrompt(revisionSource) {
  const safeWebsite = {
    name: revisionSource.name,
    seo: { title: revisionSource.seo.title, description: revisionSource.seo.description, language: revisionSource.seo.language },
    pages: revisionSource.pages.map(page => ({
      id: page.id, title: page.title, slug: page.slug,
      seoTitle: page.seoTitle, seoDescription: page.seoDescription,
      sections: page.sections.map(section => ({
        id: section.id, type: section.type, title: section.title,
        subtitle: section.subtitle, content: section.content,
        buttonText: section.buttonText, imageAlt: section.imageAlt,
        hasImage: Boolean(section.image || section.heroBackgroundImage || section.iconImage)
      }))
    }))
  };
  return `
You are an expert website quality and accessibility reviewer. Review the supplied website content for specific, actionable SEO, clarity, semantic-content and accessibility improvements.
Return ONLY JSON: {"findings":[{"scope":"page|section","pageId":"existing page id","sectionId":"existing section id for section scope","field":"one allowed field","suggestedValue":"replacement text","severity":"high|medium|low","reason":"short explanation"}]}.
Allowed page fields: seoTitle, seoDescription.
Allowed section fields: title, subtitle, content, buttonText, imageAlt.
Rules:
1. Suggest only concrete, low-risk text improvements supported by the supplied content. Do not invent facts, addresses, phone numbers, certifications, guarantees, statistics or claims.
2. Never change URLs, code, scripts, styles, colors, forms, IDs, slugs, project identity, authentication, payments or hosting settings.
3. For imageAlt, describe only the visible subject if the supplied text identifies it; otherwise do not guess.
4. Keep suggestions concise and preserve the website's language and intended meaning.
5. Do not return a finding if no safe improvement is clear. Return at most 20 findings.
6. Every pageId and sectionId must exactly match an existing item. Do not include private credentials or add fields outside the schema.
7. Return valid JSON only, without Markdown or commentary.

WEBSITE CONTENT:
${JSON.stringify(safeWebsite)}
`;
}

function buildCodeWebsitePrompt(userIdea) {
  return `
You are an expert web developer. Create production-quality website source code from this idea:
${userIdea}

Return ONLY valid JSON with exactly these string fields:
{
  "html": "A semantic HTML body fragment only (no html, head, body, style or script wrapper tags).",
  "css": "Complete responsive CSS for the HTML fragment.",
  "js": "Vanilla JavaScript for real interactions. Use safe DOM APIs and DOMContentLoaded.",
  "react": "A complete default-export React JSX component for the same website."
}

Requirements:
1. Make the design modern, polished, accessible and responsive on mobile, tablet and desktop.
2. HTML must be a body fragment using semantic elements and unique class names prefixed with acu-custom-.
3. CSS must style every HTML component and include responsive breakpoints.
4. JavaScript must implement meaningful interactions for visible buttons and controls. Do not use alert() as a substitute for real functionality.
5. React code must be a self-contained valid JSX component using React only, without external packages or imports other than React.
6. Use realistic placeholder copy, but do not invent real company addresses, phone numbers, reviews or certifications.
7. Do not include remote scripts, tracking pixels, API keys, secrets or hidden network requests.
8. Do not return Markdown fences, comments outside code strings, explanations or extra JSON fields.
9. Escape JSON string values correctly. Return valid JSON only.
`;
}

function buildLegacyPrompt(userIdea, body) {
  return `
Create a polished, responsive, single-page website design.

User idea: ${userIdea}
Website type: ${cleanText(body.storyType, "General Website", 80)}

Return ONLY valid JSON with these exact fields:
{
  "siteName": "Website name",
  "heading": "Main heading",
  "description": "Website description",
  "buttonText": "Button label",
  "bgColor": "#ffffff",
  "accent": "#6c5ce7"
}

Use relevant, original content. Use valid six-digit hex colors.
Do not return HTML or Markdown.
`;
}

export async function onRequestGet({ env = {} } = {}) {
  const providerConfig = resolveAIProviderConfig(env);
  const providerStatus = !providerConfig.supported
    ? "unsupported"
    : providerConfig.configured
      ? "configured"
      : "unconfigured";
  return Response.json({
    success: true,
    status: "API Connected",
    provider: providerConfig.provider,
    model: providerConfig.model,
    providerStatus,
    providerHealth: "configuration_only",
    retryPolicy: { maxRetries: 2, retryableStatuses: [500, 502, 503, 504], rateLimitAutoRetry: false },
    automaticProviderFallback: false,
    message: "AI provider configuration status only; no live provider request was made."
  });
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return jsonError(previewDatabaseIsolationError().error, 503);
  let platformUser = null;
  let quota = null;
  const refundReservedCredit = async () => {
    if (!quota?.creditUsed || !platformUser?.id) return;
    try {
      await refundGenerationCredit({ db: env.DB, userId: platformUser.id, creditId: quota.creditId });
      quota.creditUsed = false;
    } catch (refundError) {
      console.error("Could not refund a failed AI generation credit:", refundError?.message || refundError);
    }
  };
  try {
    // Public generation must be tied to a verified platform account. The explicit
    // test-only escape hatch keeps isolated unit fixtures deterministic and is not
    // a production configuration option.
    try { platformUser = await getPlatformUser(request, env); }
    catch (authError) {
      return jsonError(authError?.message || "Platform account session could not be verified.", authError?.status || 401);
    }
    if (!platformUser && env?.ACU_TEST_ALLOW_ANONYMOUS_GENERATION !== "true") {
      return jsonError("Sign in to your ACU account before using AI generation.", 401);
    }

    const providerConfig = resolveAIProviderConfig(env);
    if (!providerConfig.supported) {
      return jsonError(
        `Website AI provider "${providerConfig.provider}" is not supported. Gemini is currently the only implemented provider.`,
        503
      );
    }
    if (!providerConfig.configured) {
      return jsonError("GEMINI_API_KEY is missing. Add it in the isolated Preview environment variables.", 503);
    }

    const parsedBody = await readRequestBody(request);
    if (parsedBody.error) return jsonError(parsedBody.error, parsedBody.status);

    let body;
    try {
      body = JSON.parse(parsedBody.text);
    } catch {
      return jsonError("Request body must be valid JSON.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonError("Request body must be a JSON object.", 400);
    }

    const rawIdea = body.prompt || body.idea;
    const userIdea = typeof rawIdea === "string" ? rawIdea.trim() : "";

    if (!userIdea) {
      return jsonError("Please enter your website idea.", 400);
    }
    if (Array.from(userIdea).length > 5000) {
      return jsonError("Website idea must be 5,000 characters or fewer.", 413);
    }

    const fullWebsiteMode = body.mode === "fullWebsite";
    const fullCodeMode = body.mode === "fullCode";
    const reviseWebsiteMode = body.mode === "reviseWebsite";
    const reviseSelectionMode = body.mode === "reviseSelection";
    const qualityReviewMode = body.mode === "qualityReview";
    let revisionSource = null;
    let selectionTarget = null;

    if (reviseWebsiteMode || reviseSelectionMode || qualityReviewMode) {
      const input = body.website;
      if (!input || typeof input !== "object" || Array.isArray(input) ||
          !Array.isArray(input.pages) || input.pages.length < 1 || input.pages.length > 8) {
        return jsonError("A valid current website with 1–8 pages is required for AI editing.", 400);
      }
      const revisionCustomFontNames = Array.isArray(input.customFontNames)
        ? input.customFontNames.slice(0, 4).map(name => cleanText(name, "", 48).replace(/[^A-Za-z0-9 _-]/g, "").trim())
        : [];
      revisionSource = {
        name: cleanText(input.name, "My Website", 100),
        customFontNames: revisionCustomFontNames,
        theme: input.theme && typeof input.theme === "object" ? {
          background: validColor(input.theme.background, "#ffffff"),
          surface: validColor(input.theme.surface, "#f3f4f6"),
          text: validColor(input.theme.text, "#172033"),
          accent: validColor(input.theme.accent, "#6c5ce7"),
          font: validFont(input.theme.font, revisionCustomFontNames)
        } : {},
        seo: input.seo && typeof input.seo === "object" ? {
          title: cleanText(input.seo.title, "", 150),
          description: cleanText(input.seo.description, "", 300),
          faviconUrl: safeImageUrl(input.seo.faviconUrl),
          language: normalizeWebsiteLanguage(input.seo.language)
        } : {},
        pages: input.pages.map((page, pageIndex) => ({
          id: cleanText(page?.id, "", 80),
          title: cleanText(page?.title, `Page ${pageIndex + 1}`, 100),
          slug: pageIndex === 0 ? "index" : slugify(page?.slug || page?.title),
          seoTitle: cleanText(page?.seoTitle, "", 150),
          seoDescription: cleanText(page?.seoDescription, "", 300),
          socialImageUrl: safeImageUrl(page?.socialImageUrl),
          noIndex: page?.noIndex === true,
          sections: Array.isArray(page?.sections) ? page.sections.slice(0, 20).map(section => ({
            id: cleanText(section?.id, "", 80),
            type: SECTION_TYPES.includes(section?.type) ? section.type : "about",
            title: cleanText(section?.title, "Section", 150),
            subtitle: cleanText(section?.subtitle, "", 500),
            content: cleanText(section?.content, "", 3000),
            buttonText: cleanText(section?.buttonText, "", 80),
            buttonUrl: safeWebsiteLink(section?.buttonUrl),
            image: safeImageUrl(section?.image),
            iconImage: safeImageUrl(section?.iconImage),
            heroBackgroundImage: safeImageUrl(section?.heroBackgroundImage),
            hasLocalImage: section?.hasLocalImage === true,
            hasLocalHeroBackgroundImage: section?.hasLocalHeroBackgroundImage === true,
            hasLocalIconImage: section?.hasLocalIconImage === true,
            imageAlt: cleanText(section?.imageAlt, "", 300),
            backgroundColor: validColor(section?.backgroundColor, ""),
            textColor: validColor(section?.textColor, ""),
            textAlign: ["left", "center", "right"].includes(section?.textAlign) ? section.textAlign : "center",
            paddingY: Number.isFinite(Number(section?.paddingY)) ? Math.min(160, Math.max(24, Math.round(Number(section.paddingY)))) : 65,
            cornerRadius: Number.isFinite(Number(section?.cornerRadius)) ? Math.min(40, Math.max(0, Math.round(Number(section.cornerRadius)))) : 0,
            shadow: ["none", "soft", "lifted"].includes(section?.shadow) ? section.shadow : "none",
            heroOverlayOpacity: Number.isFinite(Number(section?.heroOverlayOpacity)) ? Math.min(90, Math.max(0, Math.round(Number(section.heroOverlayOpacity)))) : 62,
            heroBackgroundPosition: ["center", "center top", "center bottom", "left center", "right center", "left top", "right top", "left bottom", "right bottom"].includes(section?.heroBackgroundPosition) ? section.heroBackgroundPosition : "center",
            items: Array.isArray(section?.items) ? section.items.slice(0, 12).map(item => cleanText(String(item), "", 300)) : []
          })) : []
        }))
      };
      if (JSON.stringify(revisionSource).length > 42000) {
        return jsonError("The current website is too large for an AI revision request. Reduce its content or images and try again.", 413);
      }
      if (reviseSelectionMode) {
        const selection = body.selection;
        const scope = selection?.scope;
        const pageId = cleanText(selection?.pageId, "", 80);
        const sectionId = cleanText(selection?.sectionId, "", 80);
        if (!["page", "section"].includes(scope) || !pageId || (scope === "section" && !sectionId)) {
          return jsonError("Choose a valid page or section before requesting an AI edit.", 400);
        }
        const page = revisionSource.pages.find(candidate => candidate.id === pageId);
        if (!page) return jsonError("The selected page no longer exists. Refresh the editor and try again.", 404);
        if (scope === "section") {
          const section = page.sections.find(candidate => candidate.id === sectionId);
          if (!section) return jsonError("The selected section no longer exists. Refresh the editor and try again.", 404);
          selectionTarget = { scope, page, section };
        } else {
          selectionTarget = { scope, page };
        }
      }
    }

    const prompt = qualityReviewMode
      ? buildQualityReviewPrompt(revisionSource)
      : reviseSelectionMode
      ? buildSelectionRevisionPrompt(userIdea, revisionSource, selectionTarget)
      : reviseWebsiteMode
        ? buildWebsiteRevisionPrompt(userIdea, revisionSource)
        : fullWebsiteMode
        ? buildFullWebsitePrompt(userIdea)
        : fullCodeMode
          ? buildCodeWebsitePrompt(userIdea)
          : buildLegacyPrompt(userIdea, body);

    try {
      quota = await consumeGenerationQuota({
        db: env.DB,
        request,
        salt: env.GENERATION_RATE_LIMIT_SALT || env.CLOUDFLARE_ACCOUNT_ID || "acu-generation-v1",
        userId: platformUser?.id || null
      });
    } catch (quotaError) {
      console.error("Website Studio generation quota storage is unavailable:", quotaError?.message || quotaError);
      return jsonError(
        "AI generation is temporarily unavailable because its usage-limit storage could not be accessed. Please try again later.",
        503
      );
    }

    if (quota.unavailable) {
      return jsonError(
        "AI generation is temporarily unavailable because its usage-limit database is not configured. Please try again later.",
        503
      );
    }

    if (!quota.allowed) {
      const quotaSubject = quota.scope === "account" ? "your account" : "this network";
      return jsonError(
        "Daily AI generation limit reached for " + quotaSubject + ". Please try again after the reset time.",
        429,
        { limit: quota.limit, resetAt: quota.resetAt, scope: quota.scope || "network", ...(typeof quota.creditsRemaining === "number" ? { creditsRemaining: quota.creditsRemaining } : {}) },
        { "Retry-After": String(quota.retryAfterSeconds) }
      );
    }

    const usage = {
      scope: quota.scope || "network",
      remaining: quota.remaining,
      creditUsed: quota.creditUsed === true,
      ...(typeof quota.creditsRemaining === "number" ? { creditsRemaining: quota.creditsRemaining } : {})
    };

    const providerResult = await callAIProvider({
      providerConfig,
      prompt,
      maxOutputTokens: fullWebsiteMode || fullCodeMode || reviseWebsiteMode || reviseSelectionMode ? 16384 : qualityReviewMode ? 4096 : 2048,
      signal: request.signal
    });
    const aiData = providerResult.data;
    const costTelemetry = buildProviderCostTelemetry(providerResult.usageMetadata, env);
    usage.provider = {
      ...providerResult.health,
      costTelemetry
    };
    // Aggregate operational telemetry only: never log prompts, generated content,
    // account/project identifiers, credentials, cookies or request headers.
    console.info("Website Studio AI cost telemetry", JSON.stringify({
      provider: providerResult.health.provider,
      model: providerResult.health.model,
      ...costTelemetry
    }));

    if (fullCodeMode) {
      const sourceLimits = { html: 100000, css: 100000, js: 50000, react: 100000 };
      for (const [field, limit] of Object.entries(sourceLimits)) {
        const value = aiData?.[field];
        if (typeof value !== "string" || !value.trim()) {
          await refundReservedCredit();
          return jsonError("AI returned incomplete website source code. Please try again.", 502);
        }
        if (value.length > limit) {
          await refundReservedCredit();
          return jsonError(`AI returned oversized ${field.toUpperCase()} source code. Please try again.`, 502);
        }
      }
      const customCode = {
        html: aiData.html,
        css: aiData.css,
        js: aiData.js,
        react: aiData.react
      };
      return Response.json({
        success: true,
        mode: "fullCode",
        customCode,
        usage
      });
    }

    if (qualityReviewMode) {
      const allowedFields = {
        page: new Set(["seoTitle", "seoDescription"]),
        section: new Set(["title", "subtitle", "content", "buttonText", "imageAlt"])
      };
      const limits = { seoTitle: 150, seoDescription: 300, title: 150, subtitle: 500, content: 3000, buttonText: 80, imageAlt: 300 };
      const findings = [];
      const rawFindings = Array.isArray(aiData?.findings) ? aiData.findings.slice(0, 20) : [];
      for (const item of rawFindings) {
        const scope = item?.scope;
        const pageId = cleanText(item?.pageId, "", 80);
        const sectionId = cleanText(item?.sectionId, "", 80);
        const field = cleanText(item?.field, "", 32);
        if (!["page", "section"].includes(scope) || !pageId || !allowedFields[scope].has(field)) continue;
        const page = revisionSource.pages.find(candidate => candidate.id === pageId);
        if (!page) continue;
        const target = scope === "page" ? page : page.sections.find(section => section.id === sectionId);
        if (!target || (scope === "section" && !sectionId)) continue;
        if (field === "imageAlt" && !(target.image || target.heroBackgroundImage || target.iconImage)) continue;
        const currentValue = typeof target[field] === "string" ? target[field] : "";
        const suggestedValue = cleanText(item?.suggestedValue, "", limits[field]);
        if (!suggestedValue || suggestedValue === currentValue) continue;
        findings.push({
          scope, pageId,
          ...(scope === "section" ? { sectionId } : {}),
          field, currentValue, suggestedValue,
          severity: ["high", "medium", "low"].includes(item?.severity) ? item.severity : "low",
          reason: cleanText(item?.reason, "Suggested text improvement.", 240)
        });
      }
      return Response.json({ success: true, mode: "qualityReview", findings, usage });
    }

    if (reviseSelectionMode) {
      try {
        let patchValue;
        if (selectionTarget.scope === "section") {
          if (!aiData?.section || typeof aiData.section !== "object" || Array.isArray(aiData.section)) {
            throw new Error("AI returned an invalid selected-section edit.");
          }
          const mergedSection = {
            ...selectionTarget.section,
            ...aiData.section,
            id: selectionTarget.section.id
          };
          const normalized = buildWebsiteSchema({
            name: revisionSource.name,
            theme: revisionSource.theme,
            seo: revisionSource.seo,
            pages: [{ ...selectionTarget.page, sections: [mergedSection] }]
          }, true, revisionSource.customFontNames, {
            ...revisionSource,
            pages: [selectionTarget.page]
          });
          patchValue = normalized.pages[0].sections.find(section => section.id === selectionTarget.section.id);
        } else {
          if (!aiData?.page || typeof aiData.page !== "object" || Array.isArray(aiData.page)) {
            throw new Error("AI returned an invalid selected-page edit.");
          }
          const mergedPage = {
            ...selectionTarget.page,
            ...aiData.page,
            id: selectionTarget.page.id
          };
          if (Array.isArray(aiData.page.sections)) {
            const usedSectionIds = new Set();
            const returnedSections = aiData.page.sections.slice(0, 20).map((section, sectionIndex) => {
              const previous = selectionTarget.page.sections.find(candidate => candidate.id === section?.id) ||
                selectionTarget.page.sections[sectionIndex];
              if (previous?.id) usedSectionIds.add(previous.id);
              return { ...(previous || {}), ...(section || {}), ...(previous?.id ? { id: previous.id } : {}) };
            });
            const untouchedSections = selectionTarget.page.sections.filter(section => !usedSectionIds.has(section.id));
            mergedPage.sections = [...returnedSections, ...untouchedSections].slice(0, 20);
          } else {
            mergedPage.sections = selectionTarget.page.sections;
          }
          const normalized = buildWebsiteSchema({
            name: revisionSource.name,
            theme: revisionSource.theme,
            seo: revisionSource.seo,
            pages: [mergedPage]
          }, true, revisionSource.customFontNames, {
            ...revisionSource,
            pages: [selectionTarget.page]
          });
          patchValue = { ...normalized.pages[0], slug: slugify(mergedPage.slug || mergedPage.title) };
        }

        if (!patchValue) throw new Error("AI did not return a usable edit for the selected target.");
        return Response.json({
          success: true,
          mode: "reviseSelection",
          patch: {
            scope: selectionTarget.scope,
            pageId: selectionTarget.page.id,
            ...(selectionTarget.scope === "section" ? { sectionId: selectionTarget.section.id } : {}),
            value: patchValue
          },
          usage
        });
      } catch (error) {
        await refundReservedCredit();
        return jsonError(error?.message || "AI returned an invalid selected edit. Please try again.", 502);
      }
    }

    if (fullWebsiteMode || reviseWebsiteMode) {
      let website;
      try {
        website = buildWebsiteSchema(aiData, reviseWebsiteMode, revisionSource?.customFontNames || [], revisionSource);
      } catch (error) {
        await refundReservedCredit();
        return jsonError(
          error?.message || "AI returned invalid website data. Please try again.",
          502
        );
      }

      return Response.json({
        success: true,
        mode: reviseWebsiteMode ? "reviseWebsite" : "fullWebsite",
        website,
        usage
      });
    }

    return Response.json({
      success: true,
      siteName: cleanText(aiData.siteName, "My Website", 100),
      heading: cleanText(aiData.heading, "Welcome to Our Website", 200),
      description: cleanText(aiData.description, "", 1000),
      buttonText: cleanText(aiData.buttonText, "Get Started", 80),
      bgColor: validColor(aiData.bgColor, "#ffffff"),
      accent: validColor(aiData.accent, "#6c5ce7"),
      usage
    });

  } catch (error) {
    await refundReservedCredit();
    if (error?.name === "AbortError") return new Response(null, { status: 499 });
    const message = error?.message || "Website generation failed.";
    const providerStatus = Number(error?.providerStatus);
    const status = providerStatus === 429
      ? 429
      : [500, 502, 503, 504].includes(providerStatus)
        ? providerStatus
        : /timed out after 45 seconds/i.test(message) ? 504 : 502;
    const details = providerStatus
      ? { providerStatus, retryCount: Number(error?.retryCount) || 0, retryAfter: error?.retryAfter || null }
      : undefined;
    const headers = providerStatus === 429 && error?.retryAfter
      ? { "Retry-After": error.retryAfter }
      : {};
    return jsonError(message, status, details, headers);
  }
}
