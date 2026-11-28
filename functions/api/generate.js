
function jsonError(message, status = 500, details = undefined) {
  return Response.json(
    { success: false, error: message, ...(details ? { details } : {}) },
    { status }
  );
}

function cleanText(value, fallback = "", max = 3000) {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, max);
}

function validColor(value, fallback) {
  return typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value)
    ? value
    : fallback;
}

function parseAIJSON(text) {
  const cleaned = String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  return JSON.parse(cleaned);
}

function buildWebsiteSchema(data) {
  if (!data || typeof data !== "object") {
    throw new Error("AI returned invalid website data.");
  }

  const name = cleanText(data.name, "My AI Website", 100);
  const rawPages = Array.isArray(data.pages) ? data.pages : [];

  if (!rawPages.length) {
    throw new Error("AI did not generate any website pages.");
  }

  const pages = rawPages.slice(0, 8).map((page, pageIndex) => {
    const title = cleanText(page.title, `Page ${pageIndex + 1}`, 100);
    const slugText = cleanText(page.slug, `page-${pageIndex + 1}`, 100)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const sections = (Array.isArray(page.sections) ? page.sections : [])
      .slice(0, 20)
      .map((section, sectionIndex) => {
        const type = ["hero", "about", "features", "contact"]
          .includes(section.type)
          ? section.type
          : "about";

        const result = {
          id: `section_${pageIndex + 1}_${sectionIndex + 1}`,
          type,
          title: cleanText(section.title, "Section", 150)
        };

        if (type === "hero") {
          result.subtitle = cleanText(section.subtitle, "", 1000);
          result.buttonText = cleanText(
            section.buttonText,
            "Get Started",
            60
          );
        }

        if (type === "about" || type === "contact") {
          result.content = cleanText(section.content, "", 3000);
        }

        if (type === "features") {
          result.items = Array.isArray(section.items)
            ? section.items
                .slice(0, 12)
                .map(item => cleanText(item, "", 180))
                .filter(Boolean)
            : [];
        }

        return result;
      });

    return {
      id: pageIndex === 0 ? "home" : `page_${pageIndex + 1}`,
      title,
      slug: pageIndex === 0
        ? "/"
        : `/${slugText || `page-${pageIndex + 1}`}`,
      sections
    };
  });

  const description = cleanText(
    data.description,
    "A website created with AI Creation Universe.",
    300
  );

  return {
    id: `site_${Date.now()}`,
    name,
    description,
    theme: {
      mode: "dark",
      background: validColor(data.theme?.background, "#0b1020"),
      surface: validColor(data.theme?.surface, "#151d32"),
      text: validColor(data.theme?.text, "#ffffff"),
      accent: validColor(data.theme?.accent, "#7c5cff"),
      font: "Arial"
    },
    pages,
    settings: {
      responsive: true,
      seo: {
        title: cleanText(data.seo?.title, name, 100),
        description: cleanText(data.seo?.description, description, 300)
      }
    }
  };
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) {
      return jsonError(
        "Gemini API Key is missing in Cloudflare.",
        500
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.", 400);
    }

    const prompt = String(body.prompt || body.idea || "").trim();

    if (!prompt) {
      return jsonError("Please enter your website idea.", 400);
    }

    if (prompt.length > 5000) {
      return jsonError("Website idea is too long. Maximum 5000 characters.", 400);
    }

    const fullWebsiteMode = body.mode === "fullWebsite";

    const aiPrompt = fullWebsiteMode
      ? `You are a senior professional website designer and content strategist.

Create a complete, original, modern, responsive website based on this user idea:

"${prompt}"

Generate a useful website with 1 to 5 pages.
The first page must be the Home page with slug "/".
Add other pages only when useful for this idea.

Every page should contain suitable sections.
Use only these section types:
- hero: title, subtitle, buttonText
- about: title, content
- features: title, items (array of strings)
- contact: title, content

The Home page should normally contain a hero section and other useful sections.
Write specific, meaningful content for the user's idea. Do not use generic filler.
Use professional, consistent colors.

Return ONLY valid JSON in exactly this structure:
{
  "name": "Website name",
  "description": "Short website description",
  "theme": {
    "background": "#0b1020",
    "surface": "#151d32",
    "text": "#ffffff",
    "accent": "#7c5cff"
  },
  "seo": {
    "title": "SEO title",
    "description": "SEO description"
  },
  "pages": [
    {
      "title": "Home",
      "slug": "/",
      "sections": [
        {
          "type": "hero",
          "title": "Main heading",
          "subtitle": "Introduction",
          "buttonText": "Get Started"
        },
        {
          "type": "features",
          "title": "Our Features",
          "items": ["Feature one", "Feature two"]
        },
        {
          "type": "about",
          "title": "About Us",
          "content": "About content"
        },
        {
          "type": "contact",
          "title": "Contact Us",
          "content": "Contact information or invitation"
        }
      ]
    }
  ]
}

Rules:
- Return valid JSON only. No Markdown or explanation.
- Use only the four allowed section types.
- All colors must be six-digit hex colors.
- Keep content relevant to the user's idea.
- Do not include HTML, JavaScript, CSS, scripts or external links.`
      : `You are an expert professional website designer.

Create a unique, modern, professional website design based on this idea:

${prompt}

Return ONLY valid JSON with these exact fields:
{
  "siteName": "Website name",
  "heading": "Main heading",
  "description": "Website description",
  "buttonText": "Button text",
  "bgColor": "#111827",
  "accent": "#7c3aed"
}

Use attractive original content. Colors must be valid hex colors.
Do not include Markdown or explanations.`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: aiPrompt }]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
            maxOutputTokens: fullWebsiteMode ? 8192 : 1024
          }
        })
      }
    );

    let data;

    try {
      data = await response.json();
    } catch {
      return jsonError("Gemini returned an invalid response.", 502);
    }

    if (!response.ok) {
      return jsonError(
        data.error?.message || "Gemini API request failed.",
        response.status
      );
    }

    const generatedText = (
      data.candidates?.[0]?.content?.parts || []
    )
      .map(part => part.text || "")
      .join("")
      .trim();

    if (!generatedText) {
      return jsonError(
        "Gemini returned an empty response.",
        502,
        data.candidates?.[0]?.finishReason || "No text returned."
      );
    }

    const result = parseAIJSON(generatedText);

    if (fullWebsiteMode) {
      const website = buildWebsiteSchema(result);

      return Response.json({
        success: true,
        website
      });
    }

    const requiredFields = [
      "siteName",
      "heading",
      "description",
      "buttonText",
      "bgColor",
      "accent"
    ];

    for (const field of requiredFields) {
      if (
        typeof result[field] !== "string" ||
        !result[field].trim()
      ) {
        throw new Error(`Invalid or missing field: ${field}`);
      }
    }

    const colorPattern = /^#[0-9a-fA-F]{6}$/;

    if (
      !colorPattern.test(result.bgColor) ||
      !colorPattern.test(result.accent)
    ) {
      throw new Error("Gemini returned invalid color values.");
    }

    return Response.json({
      success: true,
      ...result
    });

  } catch (error) {
    return jsonError(
      error.message || "Something went wrong.",
      500
    );
  }
}
