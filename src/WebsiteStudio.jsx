
import React, { useState, useEffect, useRef } from "react";
import JSZip from "jszip";

const SECTION_TYPES = [
  "hero", "about", "features", "services", "gallery",
  "testimonials", "pricing", "faq", "stats", "team",
  "contact", "form", "cta", "image", "footer"
];

const makeId = () => Math.random().toString(36).slice(2, 10);
const slugify = (value) =>
  String(value || "page").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";

const starterWebsite = () => ({
  name: "My Website",
  theme: {
    background: "#ffffff",
    surface: "#f3f4f6",
    text: "#172033",
    accent: "#6c5ce7",
    font: "Arial, sans-serif"
  },
  seo: {
    title: "My Website",
    description: "Welcome to my website."
  },
  pages: [{
    id: makeId(),
    title: "Home",
    slug: "index",
    sections: [
      {
        id: makeId(), type: "hero", title: "Create Something Amazing",
        subtitle: "Build your online presence with AI Creation Universe.",
        buttonText: "Get Started"
      },
      {
        id: makeId(), type: "features", title: "Our Features",
        items: ["Modern Design", "Easy to Use", "Mobile Friendly"]
      },
      {
        id: makeId(), type: "about", title: "About Us",
        content: "Write something about your website or business here."
      },
      {
        id: makeId(), type: "contact", title: "Contact Us",
        content: "We would love to hear from you."
      }
    ]
  }]
});

function normalizeWebsite(input) {
  const base = starterWebsite();
  if (!input || typeof input !== "object") return base;

  const pages = Array.isArray(input.pages) && input.pages.length
    ? input.pages.slice(0, 8).map((page, index) => ({
        id: page.id || makeId(),
        title: String(page.title || `Page ${index + 1}`),
        slug: index === 0 ? "index" : slugify(page.slug || page.title),
        sections: (Array.isArray(page.sections) ? page.sections : [])
          .slice(0, 20)
          .map(section => ({
            id: section.id || makeId(),
            type: SECTION_TYPES.includes(section.type) ? section.type : "about",
            title: String(section.title || ""),
            subtitle: String(section.subtitle || ""),
            content: String(section.content || ""),
            buttonText: String(section.buttonText || ""),
            image: String(section.image || ""),
            items: Array.isArray(section.items) ? section.items.map(String).slice(0, 12) : []
          }))
      }))
    : base.pages;

  return {
    name: String(input.name || input.siteName || base.name),
    theme: { ...base.theme, ...(input.theme || {}) },
    seo: { ...base.seo, ...(input.seo || {}) },
    pages
  };
}

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

function makePageHTML(website, page) {
  const theme = website.theme || {};
  const nav = website.pages.map(p =>
    `<a href="${p.slug === "index" ? "index.html" : `${escapeHTML(p.slug)}.html`}">${escapeHTML(p.title)}</a>`
  ).join("");

  const sections = page.sections.map(section => {
    const title = section.title ? `<h2>${escapeHTML(section.title)}</h2>` : "";
    const content = section.content ? `<p>${escapeHTML(section.content).replace(/\n/g, "<br>")}</p>` : "";
    const image = section.image ? `<img class="section-image" src="${escapeHTML(section.image)}" alt="">` : "";
    const items = Array.isArray(section.items) && section.items.length
      ? `<div class="items">${section.items.map(item => `<article>${escapeHTML(item)}</article>`).join("")}</div>` : "";
    const button = section.buttonText
      ? `<a class="cta-button" href="#contact">${escapeHTML(section.buttonText)}</a>` : "";

    if (section.type === "hero") {
      return `<section class="hero">${image}<h1>${escapeHTML(section.title)}</h1><p>${escapeHTML(section.subtitle)}</p>${button}</section>`;
    }
    if (section.type === "features" || section.type === "services" ||
        section.type === "gallery" || section.type === "team" ||
        section.type === "testimonials" || section.type === "pricing" ||
        section.type === "faq" || section.type === "stats") {
      return `<section>${title}${content}${image}${items}</section>`;
    }
    if (section.type === "contact" || section.type === "form") {
      return `<section id="contact">${title}${content}<form class="contact-form" onsubmit="event.preventDefault();alert('Thank you! Your message has been noted.');"><input required placeholder="Your name"><input required type="email" placeholder="Email address"><textarea required placeholder="Your message"></textarea><button>Submit</button></form></section>`;
    }
    if (section.type === "cta") return `<section class="cta">${title}${content}${button}</section>`;
    if (section.type === "image") return `<section>${title}${image}${content}</section>`;
    if (section.type === "footer") return `<footer>${content || escapeHTML(website.name)}</footer>`;
    return `<section>${title}${content}${image}${items}</section>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(website.seo?.title || website.name)}</title>
<meta name="description" content="${escapeHTML(website.seo?.description || "")}">
<style>
*{box-sizing:border-box}body{margin:0;font-family:${theme.font || "Arial,sans-serif"};background:${theme.background || "#fff"};color:${theme.text || "#172033"}}
nav{display:flex;gap:20px;flex-wrap:wrap;align-items:center;padding:18px 6%;background:${theme.surface || "#f3f4f6"}}
nav a{color:${theme.text || "#172033"};text-decoration:none;font-weight:bold}
section{padding:65px 7%;text-align:center}section:nth-child(even){background:${theme.surface || "#f3f4f6"}}
.hero{padding:110px 7%;background:${theme.accent || "#6c5ce7"};color:white}
h1{font-size:clamp(32px,5vw,58px);margin:10px 0}h2{font-size:32px}
p{font-size:18px;line-height:1.7}.cta-button,button{display:inline-block;background:${theme.accent || "#6c5ce7"};color:white;padding:13px 24px;border:0;border-radius:8px;text-decoration:none;cursor:pointer}
.hero .cta-button{background:white;color:${theme.accent || "#6c5ce7"}}
.items{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:18px;margin-top:25px}
.items article{background:${theme.surface || "#f3f4f6"};padding:25px;border-radius:12px}
.section-image{max-width:100%;max-height:420px;object-fit:cover;border-radius:12px}
.contact-form{max-width:500px;margin:25px auto;display:grid;gap:12px}
input,textarea{width:100%;padding:13px;border:1px solid #ccc;border-radius:7px;font:inherit}
textarea{min-height:120px}footer{padding:30px;text-align:center;background:${theme.surface || "#f3f4f6"}}
@media(max-width:600px){section{padding:45px 5%}nav{gap:12px}}
</style>
</head>
<body>
<nav><strong>${escapeHTML(website.name)}</strong>${nav}</nav>
<main>${sections}</main>
</body></html>`;
}

export default function WebsiteStudio({ onBack }) {
  const [website, setWebsite] = useState(starterWebsite);
  const [activePageId, setActivePageId] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [device, setDevice] = useState("desktop");
  const [showSEO, setShowSEO] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [projectName, setProjectName] = useState("My Website Project");
  const importRef = useRef(null);
  const imageRef = useRef(null);

  const activePage = website.pages.find(p => p.id === activePageId) || website.pages[0];
  const activeSection = activePage?.sections.find(s => s.id === activeSectionId);

  useEffect(() => {
    if (!activePageId && website.pages[0]) setActivePageId(website.pages[0].id);
  }, [website.pages, activePageId]);

  const updateWebsite = (changes) => setWebsite(current => ({ ...current, ...changes }));

  const updatePage = (pageId, changes) => {
    setWebsite(current => ({
      ...current,
      pages: current.pages.map(page => page.id === pageId ? { ...page, ...changes } : page)
    }));
  };

  const updateSection = (sectionId, changes) => {
    if (!activePage) return;
    updatePage(activePage.id, {
      sections: activePage.sections.map(section =>
        section.id === sectionId ? { ...section, ...changes } : section
      )
    });
  };

  const addPage = () => {
    if (website.pages.length >= 8) return setMessage("Maximum 8 pages allowed.");
    const title = `New Page ${website.pages.length}`;
    const page = {
      id: makeId(), title, slug: slugify(title) + "-" + website.pages.length,
      sections: [{ id: makeId(), type: "hero", title, subtitle: "Add your page content here.", buttonText: "" }]
    };
    updateWebsite({ pages: [...website.pages, page] });
    setActivePageId(page.id);
    setActiveSectionId(null);
  };

  const renamePage = (pageId) => {
    const page = website.pages.find(p => p.id === pageId);
    const title = window.prompt("Enter page name:", page?.title || "");
    if (!title?.trim()) return;
    updatePage(pageId, { title: title.trim(), slug: pageId === website.pages[0].id ? "index" : slugify(title) });
  };

  const duplicatePage = (pageId) => {
    if (website.pages.length >= 8) return setMessage("Maximum 8 pages allowed.");
    const page = website.pages.find(p => p.id === pageId);
    if (!page) return;
    const copy = {
      ...JSON.parse(JSON.stringify(page)),
      id: makeId(),
      title: `${page.title} Copy`,
      slug: `${slugify(page.title)}-copy-${website.pages.length}`,
      sections: page.sections.map(s => ({ ...s, id: makeId() }))
    };
    updateWebsite({ pages: [...website.pages, copy] });
    setActivePageId(copy.id);
  };

  const deletePage = (pageId) => {
    if (website.pages.length <= 1) return setMessage("At least one page is required.");
    if (!window.confirm("Delete this page?")) return;
    const pages = website.pages.filter(p => p.id !== pageId);
    updateWebsite({ pages });
    setActivePageId(pages[0].id);
    setActiveSectionId(null);
  };

  const addSection = (type) => {
    if (!activePage || activePage.sections.length >= 20) {
      return setMessage("Maximum 20 sections per page.");
    }
    const section = {
      id: makeId(), type, title: type.charAt(0).toUpperCase() + type.slice(1),
      subtitle: "Write a short subtitle here.",
      content: "Add your content here.",
      buttonText: type === "hero" || type === "cta" ? "Learn More" : "",
      items: type === "features" || type === "services" ? ["First item", "Second item", "Third item"] : []
    };
    updatePage(activePage.id, { sections: [...activePage.sections, section] });
    setActiveSectionId(section.id);
  };

  const removeSection = (sectionId) => {
    if (!activePage) return;
    updatePage(activePage.id, {
      sections: activePage.sections.filter(s => s.id !== sectionId)
    });
    setActiveSectionId(null);
  };

  const moveSection = (index, direction) => {
    if (!activePage) return;
    const sections = [...activePage.sections];
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updatePage(activePage.id, { sections });
  };

  const onSectionDrop = (event, targetIndex) => {
    event.preventDefault();
    const sourceIndex = Number(event.dataTransfer.getData("section-index"));
    if (!Number.isInteger(sourceIndex) || !activePage) return;
    const sections = [...activePage.sections];
    const [moved] = sections.splice(sourceIndex, 1);
    sections.splice(targetIndex, 0, moved);
    updatePage(activePage.id, { sections });
  };

  const generateWebsite = async () => {
    if (!prompt.trim()) return setMessage("पहले अपनी website का idea लिखें।");
    setLoading(true);
    setMessage("AI आपकी पूरी वेबसाइट बना रहा है...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), mode: "fullWebsite" })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Website generation failed.");
      const generated = normalizeWebsite(data.website || data);
      setWebsite(generated);
      setActivePageId(generated.pages[0].id);
      setActiveSectionId(null);
      setMessage("AI Website successfully generated!");
    } catch (error) {
      setMessage(error.message || "AI generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const saveProject = () => {
    try {
      const key = "acu-website-projects";
      const saved = JSON.parse(localStorage.getItem(key) || "{}");
      saved[projectName] = website;
      localStorage.setItem(key, JSON.stringify(saved));
      setMessage("Project saved on this device.");
    } catch {
      setMessage("Save failed. Images may be too large; try smaller images.");
    }
  };

  const loadProject = () => {
    try {
      const saved = JSON.parse(localStorage.getItem("acu-website-projects") || "{}");
      const names = Object.keys(saved);
      if (!names.length) return setMessage("No saved projects found on this device.");
      const choice = window.prompt("Saved projects:\n" + names.join("\n") + "\n\nType project name to load:", names[0]);
      if (!choice || !saved[choice]) return;
      const loaded = normalizeWebsite(saved[choice]);
      setWebsite(loaded);
      setActivePageId(loaded.pages[0].id);
      setMessage("Project loaded.");
    } catch {
      setMessage("Could not load saved project.");
    }
  };

  const downloadProjectJSON = () => {
    const blob = new Blob([JSON.stringify(website, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugify(website.name)}-project.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importProject = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = normalizeWebsite(JSON.parse(await file.text()));
      setWebsite(imported);
      setActivePageId(imported.pages[0].id);
      setMessage("Project imported successfully.");
    } catch {
      setMessage("Invalid project JSON file.");
    }
    event.target.value = "";
  };

  const exportWebsite = async () => {
    try {
      const zip = new JSZip();
      zip.file("index.html", makePageHTML(website, website.pages[0]));
      website.pages.slice(1).forEach(page => {
        zip.file(`${slugify(page.slug)}.html`, makePageHTML(website, page));
      });
      zip.file("README.txt",
        `${website.name}\n\nWebsite exported from AI Creation Universe.\nOpen index.html to view your website.\n\nContact and registration forms in this static export are demo forms and do not store submissions.`
      );
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slugify(website.name)}-website.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage("Website ZIP exported successfully.");
    } catch (error) {
      setMessage("ZIP export failed: " + error.message);
    }
  };

  const uploadImage = (event) => {
    const file = event.target.files?.[0];
    if (!file || !activeSection) return;
    if (!file.type.startsWith("image/")) return setMessage("Please select an image file.");
    if (file.size > 2 * 1024 * 1024) return setMessage("Image must be smaller than 2 MB.");
    const reader = new FileReader();
    reader.onload = () => updateSection(activeSection.id, { image: String(reader.result) });
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const updateItem = (index, value) => {
    const items = [...(activeSection?.items || [])];
    items[index] = value;
    updateSection(activeSection.id, { items });
  };

  const previewPage = (page) => {
    const theme = website.theme;
    return (
      <div style={{ background: theme.background, color: theme.text, fontFamily: theme.font, minHeight: 400 }}>
        <div style={{ padding: 14, background: theme.surface, display: "flex", flexWrap: "wrap", gap: 14 }}>
          <strong>{website.name}</strong>
          {website.pages.map(p => (
            <button key={p.id} onClick={() => setActivePageId(p.id)}
              style={{ border: 0, background: "transparent", color: theme.text, cursor: "pointer" }}>
              {p.title}
            </button>
          ))}
        </div>
        {page.sections.map(section => (
          <section key={section.id} onClick={() => setActiveSectionId(section.id)}
            style={{
              padding: 28, textAlign: "center", cursor: "pointer",
              background: section.type === "hero" ? theme.accent : "transparent",
              color: section.type === "hero" ? "#fff" : theme.text,
              border: activeSectionId === section.id ? "2px solid #f59e0b" : "2px solid transparent"
            }}>
            {section.image && <img src={section.image} alt="" style={{ maxWidth: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 10 }} />}
            {section.title && <h2>{section.title}</h2>}
            {section.subtitle && <p>{section.subtitle}</p>}
            {section.content && <p style={{ whiteSpace: "pre-wrap" }}>{section.content}</p>}
            {section.items?.length > 0 && (
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                {section.items.map((item, i) => <div key={i} style={{ background: theme.surface, padding: 15, borderRadius: 8 }}>{item}</div>)}
              </div>
            )}
            {section.buttonText && <button style={{ background: theme.accent, color: "white", border: 0, padding: "10px 18px", borderRadius: 7 }}>{section.buttonText}</button>}
            {(section.type === "contact" || section.type === "form") && (
              <form onSubmit={e => { e.preventDefault(); alert("Demo form submitted."); }}
                style={{ maxWidth: 400, margin: "15px auto", display: "grid", gap: 10 }}>
                <input required placeholder="Your name" />
                <input required type="email" placeholder="Email address" />
                <textarea placeholder="Your message" />
                <button type="submit">Submit</button>
              </form>
            )}
          </section>
        ))}
      </div>
    );
  };

  const inputStyle = {
    width: "100%", padding: 10, border: "1px solid #d1d5db",
    borderRadius: 7, margin: "5px 0 12px", boxSizing: "border-box"
  };
  const buttonStyle = {
    padding: "9px 12px", border: "1px solid #d1d5db",
    borderRadius: 7, background: "#fff", color: "#111827", cursor: "pointer"
  };

  return (
    <div style={{ padding: 16, color: "var(--text, #111827)", maxWidth: 1500, margin: "auto" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 18 }}>
        <button style={buttonStyle} onClick={onBack}>← Back</button>
        <h2 style={{ margin: 0, flex: 1 }}>Website Studio</h2>
        <button style={buttonStyle} onClick={saveProject}>Save</button>
        <button style={buttonStyle} onClick={loadProject}>Load</button>
        <button style={buttonStyle} onClick={downloadProjectJSON}>Export JSON</button>
        <button style={buttonStyle} onClick={() => importRef.current?.click()}>Import JSON</button>
        <button style={{ ...buttonStyle, background: "#6c5ce7", color: "#fff" }} onClick={exportWebsite}>Export Website ZIP</button>
        <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={importProject} />
      </div>

      {message && <div style={{ padding: 10, background: "#eef2ff", borderRadius: 8, marginBottom: 12 }}>{message}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 16 }}>
        <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, minWidth: 0 }}>
          <h3>AI Website Generator</h3>
          <input style={inputStyle} value={projectName} onChange={e => setProjectName(e.target.value)} placeholder="Project name for saving" />
          <textarea style={{ ...inputStyle, minHeight: 100 }} value={prompt}
            onChange={e => setPrompt(e.target.value)}
            placeholder="Describe your website. Example: Create a modern gaming website with Home, About, Services, Gallery and Contact pages..." />
          <button disabled={loading} style={{ ...buttonStyle, background: "#6c5ce7", color: "#fff", width: "100%", opacity: loading ? .6 : 1 }}
            onClick={generateWebsite}>{loading ? "Generating..." : "✨ Generate Full Website with AI"}</button>

          <hr />
          <h3>Pages Manager</h3>
          {website.pages.map(page => (
            <div key={page.id} style={{ display: "flex", gap: 5, marginBottom: 7, alignItems: "center" }}>
              <button style={{ ...buttonStyle, flex: 1, textAlign: "left", background: activePage?.id === page.id ? "#ede9fe" : "#fff" }}
                onClick={() => { setActivePageId(page.id); setActiveSectionId(null); }}>
                {page.title} <small>/{page.slug === "index" ? "" : page.slug}</small>
              </button>
              <button style={buttonStyle} title="Rename" onClick={() => renamePage(page.id)}>✎</button>
              <button style={buttonStyle} title="Duplicate" onClick={() => duplicatePage(page.id)}>⧉</button>
              <button style={buttonStyle} title="Delete" onClick={() => deletePage(page.id)}>×</button>
            </div>
          ))}
          <button style={{ ...buttonStyle, width: "100%" }} onClick={addPage}>+ Add Page</button>

          <hr />
          <h3>Section Manager</h3>
          <select style={inputStyle} defaultValue="" onChange={e => { if (e.target.value) addSection(e.target.value); e.target.value = ""; }}>
            <option value="" disabled>+ Add a section</option>
            {SECTION_TYPES.map(type => <option key={type} value={type}>{type.toUpperCase()}</option>)}
          </select>
          {activePage?.sections.map((section, index) => (
            <div key={section.id} draggable
              onDragStart={e => e.dataTransfer.setData("section-index", String(index))}
              onDragOver={e => e.preventDefault()}
              onDrop={e => onSectionDrop(e, index)}
              style={{ display: "flex", gap: 5, marginBottom: 6, alignItems: "center" }}>
              <button style={{ ...buttonStyle, flex: 1, textAlign: "left", background: activeSectionId === section.id ? "#ede9fe" : "#fff" }}
                onClick={() => setActiveSectionId(section.id)}>
                ⠿ {section.type}: {section.title || "Untitled"}
              </button>
              <button style={buttonStyle} onClick={() => moveSection(index, -1)}>↑</button>
              <button style={buttonStyle} onClick={() => moveSection(index, 1)}>↓</button>
              <button style={buttonStyle} onClick={() => removeSection(section.id)}>×</button>
            </div>
          ))}
          <small>Sections को ऊपर/नीचे खिसकाएँ या drag करके क्रम बदलें।</small>
        </div>

        <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, minWidth: 0 }}>
          <h3>Live Editor</h3>
          <label>Website Name</label>
          <input style={inputStyle} value={website.name} onChange={e => updateWebsite({ name: e.target.value })} />

          {activePage && <>
            <label>Page Name</label>
            <input style={inputStyle} value={activePage.title}
              onChange={e => updatePage(activePage.id, { title: e.target.value })} />
          </>}

          {activeSection ? <>
            <hr />
            <h3>Edit Selected Section</h3>
            <label>Section Type</label>
            <select style={inputStyle} value={activeSection.type}
              onChange={e => updateSection(activeSection.id, { type: e.target.value })}>
              {SECTION_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
            <label>Heading / Title</label>
            <input style={inputStyle} value={activeSection.title || ""}
              onChange={e => updateSection(activeSection.id, { title: e.target.value })} />
            <label>Subtitle</label>
            <textarea style={inputStyle} value={activeSection.subtitle || ""}
              onChange={e => updateSection(activeSection.id, { subtitle: e.target.value })} />
            <label>Content</label>
            <textarea style={{ ...inputStyle, minHeight: 100 }} value={activeSection.content || ""}
              onChange={e => updateSection(activeSection.id, { content: e.target.value })} />
            <label>Button Text</label>
            <input style={inputStyle} value={activeSection.buttonText || ""}
              onChange={e => updateSection(activeSection.id, { buttonText: e.target.value })} />
            <label>Section Image</label>
            <input ref={imageRef} type="file" accept="image/*" onChange={uploadImage} style={inputStyle} />
            {activeSection.image && <button style={buttonStyle} onClick={() => updateSection(activeSection.id, { image: "" })}>Remove Image</button>}
            <h4>Items / Cards</h4>
            {(activeSection.items || []).map((item, index) => (
              <div key={index} style={{ display: "flex", gap: 5 }}>
                <input style={inputStyle} value={item} onChange={e => updateItem(index, e.target.value)} />
                <button style={buttonStyle} onClick={() => updateSection(activeSection.id, { items: activeSection.items.filter((_, i) => i !== index) })}>×</button>
              </div>
            ))}
            <button style={buttonStyle} onClick={() => updateSection(activeSection.id, { items: [...(activeSection.items || []), "New item"] })}>+ Add Item</button>
          </> : <p>Select a section from the Section Manager to edit it.</p>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowTheme(!showTheme)}>🎨 Theme Settings</button>
          {showTheme && <div style={{ marginTop: 12 }}>
            {["background", "surface", "text", "accent"].map(key => (
              <label key={key} style={{ display: "block", marginBottom: 10 }}>
                {key.toUpperCase()}
                <input type="color" value={website.theme[key] || "#ffffff"}
                  onChange={e => updateWebsite({ theme: { ...website.theme, [key]: e.target.value } })}
                  style={{ display: "block", width: "100%", height: 38 }} />
              </label>
            ))}
            <label>Font Family</label>
            <select style={inputStyle} value={website.theme.font}
              onChange={e => updateWebsite({ theme: { ...website.theme, font: e.target.value } })}>
              <option value="Arial, sans-serif">Arial</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'Trebuchet MS', sans-serif">Trebuchet</option>
              <option value="Verdana, sans-serif">Verdana</option>
            </select>
          </div>}

          <hr />
          <button style={buttonStyle} onClick={() => setShowSEO(!showSEO)}>🔎 SEO Settings</button>
          {showSEO && <div style={{ marginTop: 12 }}>
            <label>SEO Title</label>
            <input style={inputStyle} value={website.seo.title}
              onChange={e => updateWebsite({ seo: { ...website.seo, title: e.target.value } })} />
            <label>SEO Description</label>
            <textarea style={inputStyle} value={website.seo.description}
              onChange={e => updateWebsite({ seo: { ...website.seo, description: e.target.value } })} />
          </div>}
        </div>
      </div>

      <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, marginTop: 18 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
          <h3 style={{ margin: 0, flex: 1 }}>Live Website Preview</h3>
          {["desktop", "tablet", "mobile"].map(size => (
            <button key={size} style={{ ...buttonStyle, background: device === size ? "#ede9fe" : "#fff" }}
              onClick={() => setDevice(size)}>{size}</button>
          ))}
        </div>
        <div style={{
          margin: "auto", width: device === "mobile" ? "375px" : device === "tablet" ? "768px" : "100%",
          maxWidth: "100%", border: "1px solid #aaa", borderRadius: 8, overflow: "auto"
        }}>
          {activePage && previewPage(activePage)}
        </div>
        <p style={{ fontSize: 12, opacity: .7 }}>
          Preview mode: select a page or section to edit. Export ZIP creates standalone HTML pages and shared navigation.
        </p>
      </div>
    </div>
  );
}
