
import { normalizeWebsiteSchema } from "./websiteSchema";

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderSection(section, theme) {
  const title = escapeHTML(section.title || "");
  const content = escapeHTML(section.content || "");
  const subtitle = escapeHTML(section.subtitle || "");
  const buttonText = escapeHTML(section.buttonText || "Learn More");

  if (section.type === "hero") {
    return `
      <section class="hero">
        <div class="hero-content">
          <h1>${title}</h1>
          <p>${subtitle}</p>
          <a class="button" href="#contact">${buttonText}</a>
        </div>
        ${section.image ? `<img class="hero-image" src="${escapeHTML(section.image)}" alt="">` : ""}
      </section>
    `;
  }

  if (section.type === "about") {
    return `
      <section class="section">
        <h2>${title}</h2>
        <p>${content}</p>
      </section>
    `;
  }

  if (section.type === "features") {
    const items = Array.isArray(section.items)
      ? section.items
      : [];

    return `
      <section class="section">
        <h2>${title}</h2>
        <div class="feature-grid">
          ${items.map(item => `
            <article class="feature-card">
              <h3>${escapeHTML(item)}</h3>
            </article>
          `).join("")}
        </div>
      </section>
    `;
  }

  if (section.type === "contact") {
    return `
      <section class="section contact" id="contact">
        <h2>${title}</h2>
        <p>${content}</p>
        <a class="button" href="mailto:hello@example.com">Contact Us</a>
      </section>
    `;
  }

  return `
    <section class="section">
      <h2>${title || "New Section"}</h2>
      <p>${content}</p>
    </section>
  `;
}

export function renderWebsiteHTML(input, pageId) {
  const website = normalizeWebsiteSchema(input);

  const page = website.pages.find(item => item.id === pageId)
    || website.pages[0];

  const theme = website.theme;
  const sections = page.sections
    .map(section => renderSection(section, theme))
    .join("\n");

  const navigation = website.pages.map(item => `
    <a href="${escapeHTML(item.slug)}">${escapeHTML(item.title)}</a>
  `).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escapeHTML(website.settings.seo.description)}">
  <title>${escapeHTML(page.title)} | ${escapeHTML(website.name)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: ${theme.background};
      color: ${theme.text};
      font-family: ${theme.font}, Arial, sans-serif;
      line-height: 1.6;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      padding: 20px 7%;
      background: ${theme.surface};
      flex-wrap: wrap;
    }
    .brand { font-size: 21px; font-weight: 800; }
    nav { display: flex; gap: 18px; flex-wrap: wrap; }
    nav a { color: ${theme.text}; text-decoration: none; }
    .hero {
      min-height: 420px;
      padding: 90px 8%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 35px;
      flex-wrap: wrap;
      background: linear-gradient(135deg, ${theme.surface}, ${theme.background});
    }
    .hero-content { max-width: 650px; }
    h1 { font-size: clamp(38px, 7vw, 68px); line-height: 1.1; }
    h2 { font-size: 32px; }
    .hero p { font-size: 19px; }
    .hero-image {
      max-width: 42%;
      max-height: 320px;
      object-fit: cover;
      border-radius: 18px;
    }
    .button {
      display: inline-block;
      margin-top: 15px;
      padding: 13px 24px;
      border-radius: 9px;
      background: ${theme.accent};
      color: white;
      text-decoration: none;
      font-weight: 700;
    }
    .section { padding: 65px 8%; }
    .section p { max-width: 800px; }
    .feature-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 18px;
    }
    .feature-card {
      padding: 25px;
      border-radius: 14px;
      background: ${theme.surface};
    }
    .contact { text-align: center; }
    footer {
      padding: 25px;
      text-align: center;
      background: ${theme.surface};
    }
    @media (max-width: 650px) {
      header { align-items: flex-start; }
      .hero-image { max-width: 100%; }
      .section { padding: 45px 6%; }
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">${escapeHTML(website.name)}</div>
    <nav>${navigation}</nav>
  </header>

  <main>
    ${sections}
  </main>

  <footer>
    © ${new Date().getFullYear()} ${escapeHTML(website.name)}
  </footer>
</body>
</html>`;
}
