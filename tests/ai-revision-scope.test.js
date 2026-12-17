import test from "node:test";
import assert from "node:assert/strict";
import { applyScopedWebsiteRevision } from "../src/studio/ai-revision-scope.js";

const current = {
  name: "Original",
  projectId: "private-project",
  theme: { accent: "#111111" },
  pages: [
    { id: "home", title: "Home", slug: "index", sections: [
      { id: "hero", title: "Old hero", content: "Keep project identity" },
      { id: "features", title: "Features", content: "Unchanged" }
    ] },
    { id: "about", title: "About", slug: "about", sections: [
      { id: "about-copy", title: "About copy", content: "Unchanged page" }
    ] }
  ]
};
const proposed = {
  name: "AI changed name",
  theme: { accent: "#ffffff" },
  pages: [
    { id: "home", title: "AI Home", slug: "index", sections: [
      { id: "hero", title: "New hero", content: "Updated" },
      { id: "features", title: "AI changed features", content: "AI output" }
    ] },
    { id: "about", title: "AI About", slug: "about", sections: [
      { id: "about-copy", title: "AI changed about", content: "AI output" }
    ] }
  ]
};

test("section-scoped AI revision changes only the selected section and preserves project identity", () => {
  const result = applyScopedWebsiteRevision(current, proposed, { type: "section", pageId: "home", sectionId: "hero" });
  assert.equal(result.projectId, "private-project");
  assert.deepEqual(result.theme, current.theme);
  assert.equal(result.pages[0].sections[0].title, "New hero");
  assert.deepEqual(result.pages[0].sections[1], current.pages[0].sections[1]);
  assert.deepEqual(result.pages[1], current.pages[1]);
});

test("page-scoped AI revision changes only the selected page", () => {
  const result = applyScopedWebsiteRevision(current, proposed, { type: "page", pageId: "about" });
  assert.deepEqual(result.pages[0], current.pages[0]);
  assert.equal(result.pages[1].title, "AI About");
  assert.equal(result.projectId, "private-project");
});

test("scoped revision fails closed when the target or AI output is missing", () => {
  assert.throws(() => applyScopedWebsiteRevision(current, proposed, { type: "section", pageId: "home", sectionId: "missing" }), /no longer exists/);
  assert.throws(() => applyScopedWebsiteRevision(current, { ...proposed, pages: [] }, { type: "page", pageId: "home" }), /did not return/);
  assert.throws(() => applyScopedWebsiteRevision(current, proposed, { type: "page", pageId: "missing" }), /no longer exists/);
});
