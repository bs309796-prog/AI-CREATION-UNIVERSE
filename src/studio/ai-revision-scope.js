function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function applyScopedWebsiteRevision(current, proposed, scope) {
  if (!isRecord(current) || !Array.isArray(current.pages) ||
      !isRecord(proposed) || !Array.isArray(proposed.pages) || !isRecord(scope)) {
    throw new Error("A valid current website, AI revision and revision scope are required.");
  }
  const type = scope.type;
  const pageId = typeof scope.pageId === "string" ? scope.pageId : "";
  if (!["page", "section"].includes(type) || !pageId) {
    throw new Error("Choose a valid page or section before applying a scoped AI edit.");
  }
  const currentPageIndex = current.pages.findIndex(page => page?.id === pageId);
  if (currentPageIndex < 0) throw new Error("The selected page no longer exists. Refresh the editor and try again.");
  const proposedPage = proposed.pages.find(page => page?.id === pageId);
  if (!proposedPage || !Array.isArray(proposedPage.sections)) {
    throw new Error("AI did not return the selected page. No changes were applied.");
  }

  const pages = [...current.pages];
  const currentPage = current.pages[currentPageIndex];
  if (type === "page") {
    pages[currentPageIndex] = { ...currentPage, ...proposedPage, id: currentPage.id };
  } else {
    const sectionId = typeof scope.sectionId === "string" ? scope.sectionId : "";
    if (!sectionId) throw new Error("Choose a section before applying a scoped AI edit.");
    const currentSectionIndex = currentPage.sections.findIndex(section => section?.id === sectionId);
    if (currentSectionIndex < 0) throw new Error("The selected section no longer exists. Refresh the editor and try again.");
    const proposedSection = proposedPage.sections.find(section => section?.id === sectionId);
    if (!proposedSection) throw new Error("AI did not return the selected section. No changes were applied.");
    const sections = [...currentPage.sections];
    sections[currentSectionIndex] = { ...sections[currentSectionIndex], ...proposedSection, id: sectionId };
    pages[currentPageIndex] = { ...currentPage, sections };
  }

  return { ...current, pages };
}
