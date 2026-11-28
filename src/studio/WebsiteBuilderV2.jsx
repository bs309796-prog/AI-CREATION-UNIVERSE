
import React, { useMemo, useState } from "react";
import JSZip from "jszip";
import {
  createWebsiteSchema,
  addWebsitePage,
  addWebsiteSection,
  removeWebsitePage,
  removeWebsiteSection,
  normalizeWebsiteSchema
} from "./websiteSchema";
import { renderWebsiteHTML } from "./websiteRenderer";

export default function WebsiteBuilderV2() {
  const [website, setWebsite] = useState(() =>
    createWebsiteSchema("My AI Website")
  );
  const [activePageId, setActivePageId] = useState("home");
  const [notice, setNotice] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activePage =
    website.pages.find(page => page.id === activePageId) ||
    website.pages[0];

  const previewHTML = useMemo(
    () => renderWebsiteHTML(website, activePage?.id),
    [website, activePage]
  );

  async function generateWithAI() {
    if (!aiPrompt.trim()) {
      setNotice("Please describe the website you want to create.");
      return;
    }

    setGenerating(true);
    setNotice("AI is creating your website. Please wait...");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          mode: "fullWebsite"
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.website) {
        throw new Error(
          data.error || "Website generation failed."
        );
      }

      const generatedWebsite = normalizeWebsiteSchema(
        data.website
      );

      if (
        !generatedWebsite.pages ||
        generatedWebsite.pages.length === 0
      ) {
        throw new Error("AI did not generate any website pages.");
      }

      setWebsite(generatedWebsite);
      setActivePageId(generatedWebsite.pages[0].id);
      setNotice("Your AI website has been generated successfully!");
    } catch (error) {
      setNotice(error.message || "Something went wrong.");
    } finally {
      setGenerating(false);
    }
  }

  function updateWebsite(patch) {
    setWebsite(old =>
      normalizeWebsiteSchema({
        ...old,
        ...patch
      })
    );
  }

  function updatePage(patch) {
    setWebsite(old => ({
      ...old,
      pages: old.pages.map(page =>
        page.id === activePage.id
          ? { ...page, ...patch }
          : page
      )
    }));
  }

  function updateSection(sectionId, patch) {
    setWebsite(old => ({
      ...old,
      pages: old.pages.map(page =>
        page.id !== activePage.id
          ? page
          : {
              ...page,
              sections: page.sections.map(section =>
                section.id === sectionId
                  ? { ...section, ...patch }
                  : section
              )
            }
      )
    }));
  }

  function createPage() {
    const title = `Page ${website.pages.length + 1}`;
    const updated = addWebsitePage(website, title);

    setWebsite(updated);
    setActivePageId(updated.pages[updated.pages.length - 1].id);
    setNotice("New page added.");
  }

  function createSection(type) {
    const defaults = {
      hero: {
        type: "hero",
        title: "Your New Heading",
        subtitle: "Write your website introduction.",
        buttonText: "Get Started"
      },
      about: {
        type: "about",
        title: "About Us",
        content: "Write something about your business."
      },
      features: {
        type: "features",
        title: "Our Features",
        items: [
          "Feature One",
          "Feature Two",
          "Feature Three"
        ]
      },
      contact: {
        type: "contact",
        title: "Contact Us",
        content: "Get in touch with us."
      }
    };

    setWebsite(old =>
      addWebsiteSection(old, activePage.id, defaults[type])
    );

    setNotice(`${type} section added.`);
  }

  function exportPage() {
    const blob = new Blob([previewHTML], {
      type: "text/html;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      `${activePage.slug.replaceAll("/", "") || "home"}.html`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("HTML page downloaded.");
  }

  async function exportCompleteWebsite() {
    if (!website.pages || website.pages.length === 0) {
      setNotice("There are no pages to export.");
      return;
    }

    setExporting(true);
    setNotice("Preparing your complete website ZIP...");

    try {
      const zip = new JSZip();
      const usedPaths = new Set();

      website.pages.forEach((page, index) => {
        const rawSlug = String(page.slug || "").trim();
        const cleanSlug = rawSlug
          .replace(/^\/+|\/+$/g, "")
          .split("/")
          .filter(Boolean)
          .map(part =>
            part
              .replace(/[^a-zA-Z0-9_-]/g, "-")
              .replace(/-+/g, "-")
          )
          .filter(Boolean)
          .join("/");

        const isHome =
          rawSlug === "/" ||
          cleanSlug === "" ||
          page.id === "home";

        let filePath = isHome
          ? "index.html"
          : `${cleanSlug}/index.html`;

        if (usedPaths.has(filePath)) {
          throw new Error(
            `Duplicate page URL found: ${page.slug}. Please give each page a unique URL slug.`
          );
        }

        usedPaths.add(filePath);

        const html = renderWebsiteHTML(website, page.id);

        if (!html || typeof html !== "string") {
          throw new Error(
            `Could not generate HTML for page: ${page.title || index + 1}`
          );
        }

        zip.file(filePath, html);
      });

      zip.file(
        "README.txt",
        [
          `${website.name || "My Website"}`,
          "",
          "Complete website export",
          "",
          "How to publish:",
          "1. Extract this ZIP file.",
          "2. Upload the extracted website files to your static hosting provider.",
          "3. Keep the folder structure unchanged.",
          "",
          "The home page is index.html.",
          "Other pages are stored in their own folders.",
          "Example: register/index.html"
        ].join("\n")
      );

      const blob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: {
          level: 6
        }
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const safeName = String(website.name || "my-website")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "my-website";

      link.href = url;
      link.download = `${safeName}-complete-website.zip`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1500);

      setNotice(
        `Complete website ZIP downloaded successfully (${website.pages.length} pages).`
      );
    } catch (error) {
      setNotice(error.message || "Complete website export failed.");
    } finally {
      setExporting(false);
    }
  }

  const inputStyle = {
    width: "100%",
    padding: "11px",
    margin: "6px 0 14px",
    borderRadius: "8px",
    border: "1px solid #374151",
    background: "#111827",
    color: "white",
    boxSizing: "border-box"
  };

  const buttonStyle = {
    padding: "10px 14px",
    border: "1px solid #475569",
    borderRadius: "8px",
    background: "#252d45",
    color: "white",
    cursor: "pointer"
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: "20px",
        background: "#080b18",
        color: "white",
        fontFamily: "Arial,sans-serif",
        boxSizing: "border-box"
      }}
    >
      <h1>AI Website Builder</h1>

      <p style={{ color: "#9ca3af" }}>
        Create pages, edit sections and preview your website.
      </p>

      <div
        style={{
          padding: "18px",
          margin: "20px 0",
          borderRadius: "12px",
          background: "#151b2e",
          border: "1px solid #374151"
        }}
      >
        <h2>✨ Create Website with AI</h2>

        <p style={{ color: "#9ca3af" }}>
          Describe your dream website. AI will generate
          pages and content.
        </p>

        <textarea
          value={aiPrompt}
          onChange={e => setAiPrompt(e.target.value)}
          placeholder="Example: Create a professional gaming website with Home, About, Tournaments and Contact pages..."
          rows={4}
          style={{
            ...inputStyle,
            marginTop: "10px",
            resize: "vertical"
          }}
        />

        <button
          onClick={generateWithAI}
          disabled={generating || !aiPrompt.trim()}
          style={{
            ...buttonStyle,
            background: "#6d45d9",
            border: "none",
            opacity: generating || !aiPrompt.trim() ? 0.6 : 1
          }}
        >
          {generating
            ? "Generating Website..."
            : "✨ Generate Complete Website"}
        </button>
      </div>

      <div className="builder-layout">
        <aside
          style={{
            padding: "16px",
            background: "#151b2e",
            borderRadius: "12px",
            minWidth: 0
          }}
        >
          <label>Website Name</label>

          <input
            style={inputStyle}
            value={website.name}
            onChange={e =>
              updateWebsite({ name: e.target.value })
            }
          />

          <label>Website Background</label>

          <input
            type="color"
            style={inputStyle}
            value={website.theme.background}
            onChange={e =>
              updateWebsite({
                theme: {
                  ...website.theme,
                  background: e.target.value
                }
              })
            }
          />

          <label>Accent Color</label>

          <input
            type="color"
            style={inputStyle}
            value={website.theme.accent}
            onChange={e =>
              updateWebsite({
                theme: {
                  ...website.theme,
                  accent: e.target.value
                }
              })
            }
          />

          <hr />

          <h3>Website Pages</h3>

          {website.pages.map(page => (
            <button
              key={page.id}
              onClick={() => setActivePageId(page.id)}
              style={{
                ...buttonStyle,
                display: "block",
                width: "100%",
                marginBottom: "8px",
                background:
                  page.id === activePage.id
                    ? "#6d45d9"
                    : "#252d45"
              }}
            >
              {page.title}
            </button>
          ))}

          <button
            onClick={createPage}
            style={{
              ...buttonStyle,
              width: "100%",
              marginBottom: "10px"
            }}
          >
            + Add Page
          </button>

          <button
            disabled={website.pages.length <= 1}
            onClick={() => {
              const updated = removeWebsitePage(
                website,
                activePage.id
              );

              setWebsite(updated);
              setActivePageId(updated.pages[0].id);
              setNotice("Page removed.");
            }}
            style={{
              ...buttonStyle,
              width: "100%",
              opacity: website.pages.length <= 1 ? 0.5 : 1
            }}
          >
            Delete Current Page
          </button>

          <hr />

          <h3>Page Settings</h3>

          <label>Page Title</label>

          <input
            style={inputStyle}
            value={activePage.title}
            onChange={e =>
              updatePage({ title: e.target.value })
            }
          />

          <label>Page URL Slug</label>

          <input
            style={inputStyle}
            value={activePage.slug}
            onChange={e =>
              updatePage({ slug: e.target.value })
            }
          />

          <hr />

          <h3>Add Sections</h3>

          {["hero", "about", "features", "contact"].map(type => (
            <button
              key={type}
              onClick={() => createSection(type)}
              style={{
                ...buttonStyle,
                width: "100%",
                marginBottom: "8px",
                textTransform: "capitalize"
              }}
            >
              + {type} Section
            </button>
          ))}

          <hr />

          <h3>Edit Sections</h3>

          {activePage.sections.map(section => (
            <div
              key={section.id}
              style={{
                padding: "12px",
                marginBottom: "12px",
                borderRadius: "9px",
                background: "#0e1425"
              }}
            >
              <strong>{section.type.toUpperCase()}</strong>

              <label>Heading</label>

              <input
                style={inputStyle}
                value={section.title || ""}
                onChange={e =>
                  updateSection(section.id, {
                    title: e.target.value
                  })
                }
              />

              {section.type === "hero" && (
                <>
                  <label>Subtitle</label>

                  <textarea
                    style={inputStyle}
                    value={section.subtitle || ""}
                    onChange={e =>
                      updateSection(section.id, {
                        subtitle: e.target.value
                      })
                    }
                  />

                  <label>Button Text</label>

                  <input
                    style={inputStyle}
                    value={section.buttonText || ""}
                    onChange={e =>
                      updateSection(section.id, {
                        buttonText: e.target.value
                      })
                    }
                  />
                </>
              )}

              {(section.type === "about" ||
                section.type === "contact") && (
                <>
                  <label>Content</label>

                  <textarea
                    style={inputStyle}
                    rows={3}
                    value={section.content || ""}
                    onChange={e =>
                      updateSection(section.id, {
                        content: e.target.value
                      })
                    }
                  />
                </>
              )}

              {section.type === "features" && (
                <>
                  <label>Features (one per line)</label>

                  <textarea
                    style={inputStyle}
                    rows={4}
                    value={(section.items || []).join("\n")}
                    onChange={e =>
                      updateSection(section.id, {
                        items: e.target.value.split("\n")
                      })
                    }
                  />
                </>
              )}

              <button
                onClick={() => {
                  setWebsite(old =>
                    removeWebsiteSection(
                      old,
                      activePage.id,
                      section.id
                    )
                  );

                  setNotice("Section removed.");
                }}
                style={{
                  ...buttonStyle,
                  background: "#991b1b"
                }}
              >
                Delete Section
              </button>
            </div>
          ))}
        </aside>

        <section
          style={{
            minWidth: 0,
            background: "#151b2e",
            padding: "14px",
            borderRadius: "12px"
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
              marginBottom: "12px"
            }}
          >
            <h3>Live Website Preview</h3>

            <button
              onClick={exportPage}
              style={buttonStyle}
            >
              Download This Page
            </button>

            <button
              onClick={exportCompleteWebsite}
              disabled={exporting || website.pages.length === 0}
              style={{
                ...buttonStyle,
                background: "#16734a",
                border: "none",
                opacity: exporting ? 0.6 : 1
              }}
            >
              {exporting
                ? "Preparing ZIP..."
                : "Download Complete Website (ZIP)"}
            </button>
          </div>

          <iframe
            title="Website preview"
            srcDoc={previewHTML}
            sandbox="allow-scripts"
            style={{
              width: "100%",
              height: "750px",
              border: "1px solid #475569",
              borderRadius: "10px",
              background: "white"
            }}
          />

          {notice && (
            <p style={{ color: "#a5b4fc" }}>
              {notice}
            </p>
          )}
        </section>
      </div>

      <style>{`
        .builder-layout {
          display: grid;
          grid-template-columns: minmax(260px, 360px) minmax(0, 1fr);
          gap: 18px;
          align-items: start;
        }

        @media(max-width:850px) {
          .builder-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}
