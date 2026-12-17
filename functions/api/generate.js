import { getPlatformUser } from "./_platform-auth.js";

import { consumeGenerationQuota, refundGenerationCredit } from "./_generation-quota.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";
import { normalizeWebsiteLanguage } from "../../src/studio/website-language.js";
import { resolveGenerationBudget, sanitizeProviderUsage, buildGenerationCostTelemetry } from "./_generation-cost-policy.js";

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

function validFont(value, customFontNames = []) {
  const allowed = [
    "Arial, sans-serif",
    "Georgia, serif",
    "'Trebuchet MS', sans-serif",
    "Verdana, sans-serif"
  ];
  if (allowed.includes(value)) return value;
  const customMatch = customFontNames.some(name => value === `"${name}", sans-serif`);
  return customMatch ? value : "Arial, sans-serif";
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

function buildWebsiteSchema(data, preserveIds = false, customFontNames = []) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("AI returned an invalid website structure.");
  }

  const defaultTheme = {
    background: "#ffffff",
    surface: "#f3f4f6",
    text: "#172033",
    accent: "#6c5ce7",
    font: "Arial, sans-serif"
  };

  const rawPages = Array.isArray(data.pages)
    ? data.pages.filter(page => page && typeof page === "object" && !Array.isArray(page))
    : [];
  const usedSlugs = new Set();
  const usedRevisionIds = new Set();

  const pages = rawPages.slice(0, 8).map((page, pageIndex) => {
    const rawSections = Array.isArray(page.sections)
      ? page.sections.filter(section => section && typeof section === "object" && !Array.isArray(section))
      : [];

    const sections = rawSections.slice(0, 20).map(section => {
      const type = SECTION_TYPES.includes(section.type)
        ? section.type
        : "about";

      const normalizedSection = {
        id: preserveIds ? safeRevisionId(section.id, usedRevisionIds) : crypto.randomUUID(),
        type,
        title: cleanText(section.title, "Section", 150),
        subtitle: cleanText(section.subtitle, "", 500),
        content: cleanText(section.content, "", 3000),
        buttonText: cleanText(section.buttonText, "", 80),
        buttonUrl: safeWebsiteLink(section.buttonUrl),
        image: safeImageUrl(section.image),
        iconImage: safeImageUrl(section.iconImage),
        heroBackgroundImage: safeImageUrl(section.heroBackgroundImage),
        items: Array.isArray(section.items)
          ? section.items.slice(0, 12)
              .filter(item => typeof item === "string" || typeof item === "number")
              .map(item => cleanText(String(item), "", 300))
          : []
      };
      if (preserveIds && typeof section.imageAlt === "string") {
        normalizedSection.imageAlt = cleanText(section.imageAlt, "", 300);
      }
      if (preserveIds) {
        normalizedSection.cornerRadius = Number.isFinite(Number(section.cornerRadius))
          ? Math.min(40, Math.max(0, Math.round(Number(section.cornerRadius))))
          : 0;
        normalizedSection.shadow = ["none", "soft", "lifted"].includes(section.shadow) ? section.shadow : "none";
        normalizedSection.heroOverlayOpacity = Number.isFinite(Number(section.heroOverlayOpacity))
          ? Math.min(90, Math.max(0, Math.round(Number(section.heroOverlayOpacity))))
          : 62;
        normalizedSection.heroBackgroundPosition = ["center", "center top", "center bottom", "left center", "right center", "left top", "right top", "left bottom", "right bottom"].includes(section.heroBackgroundPosition)
          ? section.heroBackgroundPosition
          : "center";
      }
      if (preserveIds) {
        normalizedSection.removeImage = section.removeImage === true;
        normalizedSection.removeHeroBackgroundImage = section.removeHeroBackgroundImage === true;
        normalizedSection.removeIconImage = section.removeIconImage === true;
      }
      if (preserveIds && /^#[0-9a-fA-F]{6}$/.test(String(section.backgroundColor || ""))) {
        normalizedSection.backgroundColor = section.backgroundColor;
      }
      if (preserveIds && /^#[0-9a-fA-F]{6}$/.test(String(section.textColor || ""))) {
        normalizedSection.textColor = section.textColor;
      }
      if (preserveIds && ["left", "center", "right"].includes(section.textAlign)) {
        normalizedSection.textAlign = section.textAlign;
      }
      if (preserveIds && section.paddingY !== null && section.paddingY !== "" && Number.isFinite(Number(section.paddingY))) {
        const paddingY = Number(section.paddingY);
        normalizedSection.paddingY = Math.min(160, Math.max(24, Math.round(paddingY)));
      }
      return normalizedSection;
    });

    const title = cleanText(page.title, `Page ${pageIndex + 1}`, 100);

    let slug = pageIndex === 0 ? "index" : slugify(page.slug || title);
    if (pageIndex > 0 && slug === "index") slug = "page";
    const baseSlug = slug;
    let suffix = 2;
    while (usedSlugs.has(slug)) slug = baseSlug + "-" + suffix++;
    usedSlugs.add(slug);

    const normalizedPage = {
      id: preserveIds ? safeRevisionId(page.id, usedRevisionIds) : crypto.randomUUID(),
      title,
      slug,
      sections
    };
    if (Object.prototype.hasOwnProperty.call(page, "seoTitle")) {
      normalizedPage.seoTitle = cleanText(page.seoTitle, "", 150);
    }
    if (Object.prototype.hasOwnProperty.call(page, "seoDescription")) {
      normalizedPage.seoDescription = cleanText(page.seoDescription, "", 300);
    }
    if (preserveIds) {
      normalizedPage.socialImageUrl = safeImageUrl(page.socialImageUrl);
      normalizedPage.noIndex = page.noIndex === true;
    }
    return normalizedPage;
  });

  if (!pages.length) {
    throw new Error("AI did not create any website pages.");
  }

  const theme = data.theme && typeof data.theme === "object" && !Array.isArray(data.theme)
    ? data.theme
    : {};
  const seo = data.seo && typeof data.seo === "object" && !Array.isArray(data.seo)
    ? data.seo
    : {};

  return {
    name: cleanText(data.name, "My Website", 100),
    theme: {
      background: validColor(theme.background, defaultTheme.background),
      surface: validColor(theme.surface, defaultTheme.surface),
      text: validColor(theme.text, defaultTheme.text),
      accent: validColor(theme.accent, defaultTheme.accent),
      font: validFont(theme.font, preserveIds ? customFontNames : [])
    },
    seo: {
      title: cleanText(seo.title, data.name || "My Website", 150),
      description: cleanText(seo.description, "", 300),
      ...(preserveIds ? { faviconUrl: safeImageUrl(seo.faviconUrl), language: normalizeWebsiteLanguage(seo.language) } : { language: "en" })
    },
    pages
  };
}

async function callGemini(apiKey, prompt, env, maxOutputTokens = 8192) {
  const model = cleanText(
    env.GEMINI_MODEL,
    "gemini-3.5-flash-lite",
    100
  );

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);
  let response;
  let result;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json",
          maxOutputTokens
        }
      })
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("AI request timed out after 45 seconds. Please try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }

  try {
    result = await response.json();
  } catch {
    throw new Error("AI provider returned an invalid response. Please try again.");
  }

  if (!response.ok) {
    const message = result?.error?.message ||
      `Gemini API request failed (${response.status}).`;
    throw new Error(message);
  }

  const text = result?.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("");

  if (!text) {
    const reason = result?.candidates?.[0]?.finishReason;
    throw new Error(
      reason
        ? `AI did not return usable content. Finish reason: ${reason}`
        : "Gemini returned an empty response."
    );
  }

  return {
    data: parseAIJSON(text),
    usage: sanitizeProviderUsage(result.usageMetadata),
    model
  };
}

// Provider-neutral boundary for Website Studio generation.
// Gemini is the currently configured adapter; future providers can implement
// this same contract without changing quota, prompt, or response-normalization logic.
async function callAIProvider({ provider, apiKey, prompt, env, maxOutputTokens }) {
  switch (provider) {
    case "gemini":
      return callGemini(apiKey, prompt, env, maxOutputTokens);
    default:
      throw new Error(`Website AI provider "${provider}" is not implemented yet.`);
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

function buildWebsiteQualityReviewPrompt(website) {
  return `
You are an expert website quality reviewer specializing in accessibility (WCAG 2.2 AA), SEO, content clarity, responsive usability, security awareness and conversion UX.

Review this sanitized website structure. It contains no private keys, account data, custom scripts or customer submissions:
${JSON.stringify(website)}

Return ONLY JSON with this exact shape:
{"findings":[{"severity":"critical|high|medium|low|info","category":"accessibility|seo|content|usability|security|performance","pageId":"exact supplied page ID or empty string","sectionId":"exact supplied section ID or empty string","title":"short finding title","problem":"specific observed issue","recommendation":"concrete actionable repair"}]}

Rules:
- Only report issues supported by the supplied data. Never claim you tested a live browser, screen reader, page speed, mobile device, link destination or real HTTP response.
- Do not invent page/section IDs, content, business facts, legal compliance or certifications.
- Prioritize concrete accessibility barriers: missing image alternative text, unclear headings, ambiguous button labels, link text and form purpose when visible in the supplied data.
- Distinguish confirmed observations from things the owner must manually verify. Keep recommendations practical and concise.
- Do not recommend removing content merely because it is unfamiliar. Do not provide replacement alt text unless the supplied section title/content clearly describes the image.
- Maximum 12 findings. Avoid duplicates and generic advice. If no supported issues exist, return an empty findings array.
`;
}

function buildWebsiteRevisionPrompt(userIdea, currentWebsite, revisionScope = null) {
  return `
You are editing an existing website inside a professional visual website builder.

USER'S REQUESTED CHANGE:
${userIdea}

CURRENT WEBSITE (authoritative source to modify):
${JSON.stringify(currentWebsite)}

${revisionScope ? (revisionScope.type === "section" ? "STRICT SCOPE: Edit ONLY section ID " + revisionScope.sectionId + " on page ID " + revisionScope.pageId + ". Return the complete website schema, but copy every other page and section without any changes. Do not rename, reorder, add or remove anything outside the selected section. Preserve all IDs." : "STRICT SCOPE: Edit ONLY page ID " + revisionScope.pageId + ". Return the complete website schema, but copy every other page without any changes. Do not change the global theme or SEO, and do not modify any other page. Preserve all IDs.") : ""}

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

export async function onRequestGet() {
  return Response.json({
    success: true,
    status: "API Connected",
    message: "AI Creation Universe Generate API चालू है"
  });
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return jsonError(previewDatabaseIsolationError().error, 503);
  let platformUser = null;
  let quota = null;
  let generationMode = "legacy";
  let generationProvider = "unknown";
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
    const provider = cleanText(env.WEBSITE_AI_PROVIDER, "gemini", 32).toLowerCase();
    generationProvider = provider;
    const apiKey = provider === "gemini" ? env.GEMINI_API_KEY : "";

    if (!apiKey) {
      return jsonError(
        provider === "gemini"
          ? "GEMINI_API_KEY is missing. Add it in Cloudflare environment variables."
          : `Website AI provider "${provider}" is not configured. Gemini is the currently available provider.`,
        503
      );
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

    const userIdea = cleanText(
      body.prompt || body.idea,
      "",
      5000
    );

    if (!userIdea) {
      return jsonError("Please enter your website idea.", 400);
    }

    try { platformUser = await getPlatformUser(request, env); }
    catch (authError) {
      return jsonError(authError?.message || "Platform account session could not be verified.", authError?.status || 401);
    }

    generationMode = cleanText(body.mode, "legacy", 32);
    const fullWebsiteMode = body.mode === "fullWebsite";
    const fullCodeMode = body.mode === "fullCode";
    const reviseWebsiteMode = body.mode === "reviseWebsite";
    const qualityReviewMode = body.mode === "qualityReview";
    let revisionSource = null;
    let revisionScope = null;

    let qualityReviewSource = null;
    if (qualityReviewMode) {
      const input = body.website;
      if (!input || typeof input !== "object" || Array.isArray(input) ||
          !Array.isArray(input.pages) || input.pages.length < 1 || input.pages.length > 8) {
        return jsonError("A valid website with 1–8 pages is required for AI quality review.", 400);
      }
      qualityReviewSource = {
        name: cleanText(input.name, "Website", 100),
        seo: {
          title: cleanText(input.seo?.title, "", 150),
          description: cleanText(input.seo?.description, "", 300)
        },
        theme: {
          background: validColor(input.theme?.background, "#ffffff"),
          surface: validColor(input.theme?.surface, "#f3f4f6"),
          text: validColor(input.theme?.text, "#172033"),
          accent: validColor(input.theme?.accent, "#6c5ce7")
        },
        pages: input.pages.map((page, index) => ({
          id: cleanText(page?.id, "", 80),
          title: cleanText(page?.title, "Page " + (index + 1), 100),
          slug: slugify(page?.slug || page?.title),
          seoTitle: cleanText(page?.seoTitle, "", 150),
          seoDescription: cleanText(page?.seoDescription, "", 300),
          sections: Array.isArray(page?.sections) ? page.sections.slice(0, 20).map(section => ({
            id: cleanText(section?.id, "", 80),
            type: SECTION_TYPES.includes(section?.type) ? section.type : "about",
            title: cleanText(section?.title, "", 150),
            subtitle: cleanText(section?.subtitle, "", 300),
            content: cleanText(section?.content, "", 1200),
            buttonText: cleanText(section?.buttonText, "", 80),
            buttonUrlPresent: Boolean(cleanText(section?.buttonUrl, "", 2048)),
            imagePresent: Boolean(safeImageUrl(section?.image) || safeImageUrl(section?.heroBackgroundImage) || safeImageUrl(section?.iconImage) || section?.hasLocalImage || section?.hasLocalHeroBackgroundImage || section?.hasLocalIconImage),
            imageAlt: cleanText(section?.imageAlt, "", 300),
            items: Array.isArray(section?.items) ? section.items.slice(0, 8).map(item => cleanText(String(item), "", 200)) : []
          })) : []
        }))
      };
      if (JSON.stringify(qualityReviewSource).length > 30000) {
        return jsonError("This website is too large for AI quality review. Review fewer pages or reduce content and try again.", 413);
      }
    }

    if (reviseWebsiteMode) {
      const input = body.website;
      if (!input || typeof input !== "object" || Array.isArray(input) ||
          !Array.isArray(input.pages) || input.pages.length < 1 || input.pages.length > 8) {
        return jsonError("A valid current website with 1–8 pages is required for AI editing.", 400);
      }
      revisionSource = {
        name: cleanText(input.name, "My Website", 100),
        customFontNames: Array.isArray(input.customFontNames)
          ? input.customFontNames.slice(0, 4).map(name => cleanText(name, "", 48).replace(/[^A-Za-z0-9 _-]/g, "").trim())
          : [],
        theme: input.theme && typeof input.theme === "object" ? {
          background: validColor(input.theme.background, "#ffffff"),
          surface: validColor(input.theme.surface, "#f3f4f6"),
          text: validColor(input.theme.text, "#172033"),
          accent: validColor(input.theme.accent, "#6c5ce7"),
          font: validFont(input.theme.font)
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
      if (body.revisionScope !== undefined) {
        const candidate = body.revisionScope;
        if (!candidate || typeof candidate !== "object" || Array.isArray(candidate) ||
            !["page", "section"].includes(candidate.type)) {
          return jsonError("Invalid AI revision scope.", 400);
        }
        const pageId = cleanText(candidate.pageId, "", 80);
        const page = revisionSource.pages.find(item => item.id === pageId);
        if (!page) return jsonError("The selected page is not part of this website.", 400);
        if (candidate.type === "section") {
          const sectionId = cleanText(candidate.sectionId, "", 80);
          if (!sectionId || !page.sections.some(section => section.id === sectionId)) {
            return jsonError("The selected section is not part of this page.", 400);
          }
          revisionScope = { type: "section", pageId, sectionId };
        } else {
          revisionScope = { type: "page", pageId };
        }
      }
      if (JSON.stringify(revisionSource).length > 42000) {
        return jsonError("The current website is too large for an AI revision request. Reduce its content or images and try again.", 413);
      }
    }

    const prompt = qualityReviewMode
      ? buildWebsiteQualityReviewPrompt(qualityReviewSource)
      : reviseWebsiteMode
        ? buildWebsiteRevisionPrompt(userIdea, revisionSource, revisionScope)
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
      provider,
      apiKey,
      prompt,
      env,
      maxOutputTokens: resolveGenerationBudget(generationMode, env.WEBSITE_AI_MAX_OUTPUT_TOKENS)
    });
    const aiData = providerResult.data;
    const providerUsage = providerResult.usage;
    const providerModel = providerResult.model || cleanText(env.GEMINI_MODEL, "gemini-3.5-flash-lite", 100);
    const telemetry = buildGenerationCostTelemetry({
      provider,
      model: providerModel,
      mode: generationMode,
      usage: providerUsage,
      success: true
    });
    console.info(JSON.stringify(telemetry));
    usage.provider = provider;
    usage.model = providerModel;
    usage.tokens = providerUsage;

    if (qualityReviewMode) {
      const rawFindings = Array.isArray(aiData?.findings) ? aiData.findings.slice(0, 12) : null;
      if (!rawFindings) {
        await refundReservedCredit();
        return jsonError("AI returned an invalid quality review. Please run the review again.", 502);
      }
      const allowedSeverities = new Set(["critical", "high", "medium", "low", "info"]);
      const allowedCategories = new Set(["accessibility", "seo", "content", "usability", "security", "performance"]);
      const findings = rawFindings.map(item => {
        const pageId = cleanText(item?.pageId, "", 80);
        const page = qualityReviewSource.pages.find(entry => entry.id === pageId);
        const sectionId = cleanText(item?.sectionId, "", 80);
        const section = page?.sections.find(entry => entry.id === sectionId);
        return {
          severity: allowedSeverities.has(item?.severity) ? item.severity : "info",
          category: allowedCategories.has(item?.category) ? item.category : "content",
          pageId: page ? page.id : "",
          sectionId: section ? section.id : "",
          title: cleanText(item?.title, "Quality suggestion", 120),
          problem: cleanText(item?.problem, "", 500),
          recommendation: cleanText(item?.recommendation, "", 700)
        };
      }).filter(item => item.problem && item.recommendation);
      return Response.json({ success: true, mode: "qualityReview", findings, usage });
    }

    if (fullCodeMode) {
      const customCode = {
        html: cleanText(aiData.html, "", 100000),
        css: cleanText(aiData.css, "", 100000),
        js: cleanText(aiData.js, "", 50000),
        react: cleanText(aiData.react, "", 100000)
      };
      if (!customCode.html || !customCode.css || !customCode.js || !customCode.react) {
        await refundReservedCredit();
        return jsonError("AI returned incomplete website source code. Please try again.", 502);
      }
      return Response.json({
        success: true,
        mode: "fullCode",
        customCode,
        usage
      });
    }

    if (fullWebsiteMode || reviseWebsiteMode) {
      let website;
      try {
        website = buildWebsiteSchema(aiData, reviseWebsiteMode, revisionSource?.customFontNames || []);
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
    console.warn(JSON.stringify(buildGenerationCostTelemetry({
      provider: generationProvider,
      model: cleanText(env.GEMINI_MODEL, "gemini-3.5-flash-lite", 100),
      mode: generationMode,
      usage: null,
      success: false
    })));
    await refundReservedCredit();
    return jsonError(
      error.message || "Website generation failed.",
      500
    );
  }
}
