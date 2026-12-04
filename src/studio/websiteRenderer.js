
import { normalizeWebsiteSchema } from "./websiteSchema.js"; // Explicit extension for Node's ESM test runner.

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeColor(value, fallback) {
  return typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value)
    ? value
    : fallback;
}

function safeSlug(value, fallback = "#") {
  const slug = String(value || "").trim();
  if (
    !slug ||
    slug.startsWith("//") ||
    /^[a-z][a-z0-9+.-]*:/i.test(slug) ||
    /[\u0000-\u0020\\\\]/.test(slug)
  ) {
    return fallback;
  }

  const rawPath = slug.split(/[?#]/, 1)[0];
  let segments;
  try {
    segments = rawPath.split("/").map(segment => decodeURIComponent(segment));
  } catch {
    return fallback;
  }
  if (segments.some(segment =>
    segment === "." || segment === ".." || segment.includes("/") || segment.includes(String.fromCharCode(92))
  )) return fallback;

  return escapeHTML(slug);
}

function isCanonicalBase64(value) {
  if (typeof value !== "string" || !value) return false;
  const match = /^(?:[a-z0-9+/]{4})*(?:([a-z0-9+/]{2})==|([a-z0-9+/]{3})=)?$/i.exec(value);
  if (!match) return false;

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  if (match[1] && alphabet.indexOf(match[1][1]) % 16 !== 0) return false;
  if (match[2] && alphabet.indexOf(match[2][2]) % 4 !== 0) return false;
  return true;
}

function isCanonicalBase64(value) {
  if (typeof value !== "string" || !value) return false;
  const match = /^(?:[a-z0-9+/]{4})*(?:([a-z0-9+/]{2})==|([a-z0-9+/]{3})=)?$/i.exec(value);
  if (!match) return false;

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  if (match[1] && alphabet.indexOf(match[1][1]) % 16 !== 0) return false;
  if (match[2] && alphabet.indexOf(match[2][2]) % 4 !== 0) return false;
  return true;
}

function safeImage(value) {
  const image = String(value || "").trim();
  if (!image || image.length > 1000000 || /[\u0000-\u0020\\\\]/.test(image)) return "";

  const dataImage = /^data:image\/(png|jpeg|jpg|webp|gif);base64,(.*)$/i.exec(image);
  if (dataImage) return isCanonicalBase64(dataImage[2]) ? image : "";

  if (/^https:\/\//i.test(image)) {
    try {
      const parsed = new URL(image);
      if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return "";
      return escapeHTML(parsed.href);
    } catch {
      return "";
    }
  }

  // Same-origin asset paths are allowed; reject protocol-relative URLs,
  // encoded separators, and traversal segments before browser normalization.
  if (image.length <= 2048 && image.startsWith("/") && !image.startsWith("//")) {
    const rawPath = image.split(/[?#]/, 1)[0];
    let segments;
    try {
      segments = rawPath.split("/").map(segment => decodeURIComponent(segment));
    } catch {
      return "";
    }
    if (segments.some(segment =>
      segment === "." || segment === ".." || segment.includes("/") || segment.includes(String.fromCharCode(92))
    )) return "";
    if (/[<>"'\s]/.test(image)) return "";
    return escapeHTML(image);
  }

  return "";
}

function findRegistrationPage(pages) {
  return pages.find(page =>
    /register|registration|signup|sign-up|join/i.test(
      `${page.title} ${page.slug}`
    )
  );
}

function findContactPage(pages) {
  return pages.find(page =>
    /contact|support|help/i.test(
      `${page.title} ${page.slug}`
    )
  );
}

function renderSection(section, registrationUrl, contactUrl) {
  const title = escapeHTML(section.title || "");
  const content = escapeHTML(section.content || "");
  const subtitle = escapeHTML(section.subtitle || "");
  const buttonText = escapeHTML(
    section.buttonText || "Get Started"
  );

  if (section.type === "hero") {
    const buttonUrl = registrationUrl || contactUrl;
    const heroImage = safeImage(section.image);

    return `
      <section class="hero">
        <div class="hero-content">
          <span class="eyebrow">WELCOME</span>
          <h1>${title}</h1>
          <p>${subtitle}</p>
          ${
            buttonUrl
              ? `<a class="button" href="${buttonUrl}">${buttonText}</a>`
              : ""
          }
        </div>

        ${
          heroImage
            ? `<img class="hero-image" src="${heroImage}" alt="${title}" referrerpolicy="no-referrer" decoding="async">`
            : ""
        }
      </section>
    `;
  }

  if (section.type === "about") {
    return `
      <section class="section">
        <div class="section-inner">
          <h2>${title}</h2>
          <p>${content}</p>
        </div>
      </section>
    `;
  }

  if (section.type === "features") {
    const items = Array.isArray(section.items)
      ? section.items.slice(0, 30)
      : [];

    return `
      <section class="section">
        <div class="section-inner">
          <h2>${title}</h2>

          <div class="feature-grid">
            ${items.map(item => `
              <article class="feature-card">
                <span class="feature-mark">✦</span>
                <h3>${escapeHTML(item)}</h3>
              </article>
            `).join("")}
          </div>
        </div>
      </section>
    `;
  }

  if (section.type === "contact") {
    return `
      <section class="section contact" id="contact">
        <div class="section-inner">
          <h2>${title}</h2>
          <p>${content}</p>

          ${
            registrationUrl
              ? `<a class="button" href="${registrationUrl}">Register Now</a>`
              : ""
          }
        </div>
      </section>
    `;
  }

  return `
    <section class="section">
      <div class="section-inner">
        <h2>${title || "New Section"}</h2>
        <p>${content}</p>
      </div>
    </section>
  `;
}

export function renderWebsiteHTML(input, pageId) {
  const website = normalizeWebsiteSchema(input);

  const pages = Array.isArray(website.pages)
    ? website.pages
    : [];

  const page =
    pages.find(item => item.id === pageId) ||
    pages[0];

  if (!page) {
    return "<!DOCTYPE html><html><body><h1>No website page found.</h1></body></html>";
  }

  const theme = website.theme || {};

  const background = safeColor(theme.background, "#0b1020");
  const surface = safeColor(theme.surface, "#151d32");
  const textColor = safeColor(theme.text, "#ffffff");
  const accent = safeColor(theme.accent, "#7c5cff");

  const registrationPage = findRegistrationPage(pages);
  const contactPage = findContactPage(pages);

  const registrationUrl = registrationPage
    ? safeSlug(registrationPage.slug)
    : "";

  const contactUrl = contactPage
    ? safeSlug(contactPage.slug)
    : "#contact";

  const sections = (Array.isArray(page.sections)
    ? page.sections
    : [])
    .map(section =>
      renderSection(section, registrationUrl, contactUrl)
    )
    .join("\n");

  const navigation = pages.map(item => {
    const active = item.id === page.id;

    return `
      <a
        href="${safeSlug(item.slug)}"
        ${active ? 'aria-current="page"' : ""}
      >
        ${escapeHTML(item.title)}
      </a>
    `;
  }).join("");

  const description = escapeHTML(
    website.settings?.seo?.description ||
    website.description ||
    "A website created with AI Creation Universe."
  );

  const font = "Arial, Helvetica, sans-serif";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${description}">
  <meta name="theme-color" content="${background}">
  <title>${escapeHTML(page.title)} | ${escapeHTML(website.name)}</title>

  <style>
    * { box-sizing: border-box; }

    html { scroll-behavior: smooth; }

    body {
      margin: 0;
      background: ${background};
      color: ${textColor};
      font-family: ${font};
      line-height: 1.7;
    }

    a { transition: opacity 0.2s ease; }
    a:hover { opacity: 0.82; }

    header {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 22px;
      padding: 20px 7%;
      background: ${surface};
      flex-wrap: wrap;
      border-bottom: 1px solid rgba(255,255,255,0.08);
    }

    .brand {
      font-size: 23px;
      font-weight: 800;
      letter-spacing: 0.3px;
    }

    nav {
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }

    nav a {
      color: ${textColor};
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
    }

    nav a[aria-current="page"] { color: ${accent}; }

    .hero {
      min-height: 440px;
      padding: 90px 8%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 40px;
      flex-wrap: wrap;
      background: linear-gradient(135deg, ${surface}, ${background});
    }

    .hero-content { max-width: 680px; }

    .eyebrow {
      color: ${accent};
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 2px;
    }

    h1 {
      font-size: clamp(36px, 7vw, 68px);
      line-height: 1.12;
      margin: 14px 0;
    }

    h2 {
      font-size: clamp(26px, 4vw, 38px);
      line-height: 1.25;
    }

    h3 { line-height: 1.4; }

    .hero p {
      font-size: 19px;
      max-width: 650px;
      opacity: 0.85;
    }

    .hero-image {
      width: min(42%, 480px);
      max-height: 340px;
      object-fit: cover;
      border-radius: 20px;
    }

    .button {
      display: inline-block;
      margin-top: 18px;
      padding: 13px 25px;
      border-radius: 9px;
      background: ${accent};
      color: #ffffff;
      text-decoration: none;
      font-weight: 800;
    }

    .section { padding: 70px 8%; }

    .section-inner {
      max-width: 1150px;
      margin: 0 auto;
    }

    .section p {
      max-width: 850px;
      opacity: 0.88;
      white-space: pre-line;
    }

    .feature-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 20px;
      margin-top: 28px;
    }

    .feature-card {
      padding: 26px;
      border-radius: 15px;
      background: ${surface};
      border: 1px solid rgba(255,255,255,0.08);
    }

    .feature-mark {
      color: ${accent};
      font-size: 25px;
    }

    .contact {
      text-align: center;
      background: ${surface};
    }

    .contact .section-inner {
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    footer {
      padding: 28px 7%;
      text-align: center;
      background: ${surface};
      border-top: 1px solid rgba(255,255,255,0.08);
      font-size: 14px;
      opacity: 0.85;
    }

    @media (max-width: 700px) {
      header {
        padding: 18px 6%;
        align-items: flex-start;
        flex-direction: column;
      }

      nav { gap: 12px 17px; }

      .hero {
        padding: 60px 6%;
        min-height: auto;
      }

      .hero-image {
        width: 100%;
        max-width: 100%;
      }

      .section { padding: 48px 6%; }
      .feature-grid { grid-template-columns: 1fr; }
    }

    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      * { transition: none !important; }
    }
  </style>
</head>

<body>
  <header>
    <div class="brand">${escapeHTML(website.name)}</div>
    <nav aria-label="Main navigation">
      ${navigation}
    </nav>
  </header>

  <main>
    ${sections}
  </main>

  <footer>
    © ${new Date().getFullYear()}
    ${escapeHTML(website.name)}.
    All rights reserved.
  </footer>
</body>
</html>`;
}
