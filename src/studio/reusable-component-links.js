const COMPONENT_ID = /^[A-Za-z0-9_-]{1,80}$/;

export function attachReusableComponentLink(section, componentId) {
  if (!section || typeof section !== "object" || Array.isArray(section) ||
      typeof componentId !== "string" || !COMPONENT_ID.test(componentId)) {
    throw new TypeError("A valid section and reusable component ID are required.");
  }
  return { ...section, linkedComponentId: componentId };
}

export function updateWebsiteLinkedComponent(website, pageId, sectionId, changes) {
  if (!website || typeof website !== "object" || !Array.isArray(website.pages) ||
      !changes || typeof changes !== "object" || Array.isArray(changes)) return website;
  const sourcePage = website.pages.find(page => page.id === pageId);
  const sourceSection = sourcePage?.sections?.find(section => section.id === sectionId);
  if (!sourceSection) return website;
  const linkedId = sourceSection.linkedComponentId || "";
  const pages = website.pages.map(page => ({
    ...page,
    sections: (page.sections || []).map(section => {
      const shouldUpdate = section.id === sectionId ||
        (linkedId && section.linkedComponentId === linkedId);
      return shouldUpdate ? { ...section, ...changes, id: section.id } : section;
    })
  }));
  if (!linkedId) return { ...website, pages };
  const reusableComponents = (website.reusableComponents || []).map(component =>
    component.id === linkedId
      ? { ...component, section: { ...component.section, ...changes, id: component.section.id, linkedComponentId: undefined } }
      : component
  );
  return { ...website, pages, reusableComponents };
}

export function removeReusableComponentAndDetach(website, componentId) {
  if (!website || typeof website !== "object") return website;
  return {
    ...website,
    reusableComponents: (website.reusableComponents || []).filter(component => component.id !== componentId),
    pages: (website.pages || []).map(page => ({
      ...page,
      sections: (page.sections || []).map(section =>
        section.linkedComponentId === componentId
          ? { ...section, linkedComponentId: "" }
          : section
      )
    }))
  };
}
