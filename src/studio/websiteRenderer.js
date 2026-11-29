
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

function safeColor(value, fallback) {
  return typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value)
    ? value
    : fallback;
}

function safeImage(value) {
  const image = String(value || "").trim();

  if (/^https?:\/\//i.test(image) || /^data:image\//i.test(image)) {
    return escapeHTML(image);
  }

  return "";
}

function renderSection(section) {
  const title = escapeHTML(section.title || "");
  const content = escapeHTML(section.content || "");
  const subtitle = escapeHTML(section.subtitle || "");
  const buttonText = escapeHTML(section.buttonText || "Get Started");
  const image = safeImage(section.image);

  if (section.type === "hero") {
    return `
      <section class="hero">
        <div class="hero-content">
          <span class="eyebrow">WELCOME</span>
          <h1>${title}</h1>
          <p>${subtitle}</p>
          ${buttonText ? `<a class="button" href="#contact">${buttonText}</a>` : ""}
        </div>
        ${image ? `<img class="hero-image" src="${image}" alt="${title}">` : ""}
      </section>`;
  }

  if (section.type === "features" || section.type === "services" ||
      section.type === "gallery" || section.type === "team" ||
      section.type === "testimonials" || section.type === "pricing" ||
      section.type === "faq" || section.type === "stats") {
    const items = Array.isArray(section.items) ? section.items : [];

    return `
      <section class="section">
        <div class="section-inner">
          <h2>${title}</h2>
          <p>${content}</p>
          <div class="feature-grid">
            ${items.map(item => `
              <article class="feature-card">
                <span class="feature-mark">✦</span>
                <h3>${escapeHTML(item)}</h3>
              </article>
            `).join("")}
          </div>
        </div>
      </section>`;
  }

  if (section.type === "contact" || section.type === "form") {
    return `
      <section class="section contact" id="contact">
        <div class="section-inner">
          <h2>${title}</h2>
          <p>${content}</p>
          <form class="contact-form">
            <input required placeholder="Your name">
            <input required type="email" placeholder="Email address">
            <textarea required placeholder="Your message"></textarea>
            <button type="submit">Submit</button>
          </form>
        </div>
      </section>`;
  }

  if (section.type === "cta") {
    return `
      <section class="section cta">
        <h2>${title}</h2>
        <p>${content || subtitle}</p>
        <a class="button" href="#contact">${buttonText}</a>
      </section>`;
  }

  if (section.type === "image") {
    return `
      <section class="section">
        <h2>${title}</h2>
        ${image ? `<img class="hero-image" src="${image}" alt="${title}">` : ""}
        <p>${content}</p>
      </section>`;
  }

  if (section.type === "footer") {
    return `<footer>${content || title}</footer>`;
  }

  return `
    <section class="section">
      <div class="section-inner">
        <h2>${title}</h2>
        <p>${content || subtitle}</p>
      </div>
    </section>`;
}

export function renderWebsiteHTML(input, pageId) {
  const website = normalizeWebsiteSchema(input);
  const pages = Array.isArray(website.pages) ? website.pages : [];

  if (!pages.length) {
    return "<!DOCTYPE html><html><body><h1>No website pages found.</h1></body></html>";
  }

  const activePage = pages.find(page => page.id === pageId) || pages[0];
  const theme = website.theme || {};

  const background = safeColor(theme.background, "#0b1020");
  const surface = safeColor(theme.surface, "#151d32");
  const textColor = safeColor(theme.text, "#ffffff");
  const accent = safeColor(theme.accent, "#7c5cff");

  const navigation = pages.map(page => `
    <a href="#page-${escapeHTML(page.id)}"
       class="page-link"
       data-page-id="${escapeHTML(page.id)}">
       ${escapeHTML(page.title)}
    </a>
  `).join("");

  const allPages = pages.map(page => `
    <div class="website-page"
         id="page-${escapeHTML(page.id)}"
         data-page="${escapeHTML(page.id)}"
         ${page.id !== activePage.id ? "hidden" : ""}>
      <main>
        ${(Array.isArray(page.sections) ? page.sections : [])
          .map(renderSection).join("\n")}
      </main>
    </div>
  `).join("");

  const description = escapeHTML(
    website.settings?.seo?.description ||
    website.seo?.description ||
    website.description ||
    "A website created with AI Creation Universe."
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="${description}">
<meta name="theme-color" content="${background}">
<title>${escapeHTML(website.name)}</title>

<style>
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{
  margin:0;
  background:${background};
  color:${textColor};
  font-family:Arial,Helvetica,sans-serif;
  line-height:1.7;
}
header{
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:20px;
  flex-wrap:wrap;
  padding:20px 7%;
  background:${surface};
  border-bottom:1px solid rgba(255,255,255,.1);
}
.brand{font-size:23px;font-weight:800}
nav{display:flex;gap:18px;flex-wrap:wrap}
nav a{
  color:${textColor};
  text-decoration:none;
  font-weight:600;
  cursor:pointer;
}
nav a.active{color:${accent}}
.hero{
  min-height:420px;
  padding:85px 8%;
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:35px;
  flex-wrap:wrap;
  background:linear-gradient(135deg,${surface},${background});
}
.hero-content{max-width:680px}
.eyebrow{color:${accent};font-weight:800;letter-spacing:2px}
h1{font-size:clamp(36px,7vw,65px);line-height:1.15}
h2{font-size:clamp(25px,4vw,38px)}
.hero p{font-size:19px;max-width:650px}
.hero-image{
  width:min(42%,480px);
  max-height:340px;
  object-fit:cover;
  border-radius:18px;
}
.button,button{
  display:inline-block;
  padding:13px 23px;
  border:0;
  border-radius:8px;
  background:${accent};
  color:white;
  text-decoration:none;
  font-weight:700;
  cursor:pointer;
}
.section{padding:65px 8%}
.section-inner{max-width:1150px;margin:auto}
.section p{white-space:pre-line}
.feature-grid{
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
  gap:18px;
  margin-top:25px;
}
.feature-card{
  padding:24px;
  background:${surface};
  border-radius:14px;
  border:1px solid rgba(255,255,255,.08);
}
.feature-mark{color:${accent};font-size:24px}
.contact{text-align:center;background:${surface}}
.contact-form{
  max-width:480px;
  margin:25px auto;
  display:grid;
  gap:12px;
}
input,textarea{
  width:100%;
  padding:13px;
  border-radius:8px;
  border:1px solid #9ca3af;
  font:inherit;
}
textarea{min-height:110px}
footer{
  padding:25px;
  text-align:center;
  background:${surface};
}
[hidden]{display:none!important}
@media(max-width:700px){
  header{align-items:flex-start;flex-direction:column;padding:18px 6%}
  nav{gap:12px}
  .hero{padding:55px 6%}
  .hero-image{width:100%}
  .section{padding:45px 6%}
  .feature-grid{grid-template-columns:1fr}
}
</style>
</head>

<body>
<header>
  <div class="brand">${escapeHTML(website.name)}</div>
  <nav aria-label="Website navigation">
    ${navigation}
  </nav>
</header>

${allPages}

<footer>© ${new Date().getFullYear()} ${escapeHTML(website.name)}. All rights reserved.</footer>

<script>
(function(){
  const pages = document.querySelectorAll(".website-page");
  const links = document.querySelectorAll(".page-link");

  function showPage(id){
    const target = document.getElementById("page-" + id);
    if(!target) return;

    pages.forEach(page => {
      page.hidden = page !== target;
    });

    links.forEach(link => {
      const active = link.dataset.pageId === id;
      link.classList.toggle("active", active);
      if(active) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    });

    window.scrollTo(0,0);
  }

  links.forEach(link => {
    link.addEventListener("click", function(event){
      event.preventDefault();
      const id = this.dataset.pageId;
      showPage(id);
      history.replaceState(null,"","#page-" + id);
    });
  });

  document.querySelectorAll(".contact-form").forEach(form => {
    form.addEventListener("submit", function(event){
      event.preventDefault();
      alert("Demo form submitted. Backend registration connection is not configured here.");
    });
  });

  const hash = location.hash.match(/^#page-(.+)$/);
  showPage(hash ? hash[1] : "${escapeHTML(activePage.id)}");
})();
</script>
</body>
</html>`;
}
