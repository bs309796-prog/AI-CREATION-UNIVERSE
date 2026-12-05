const COMPONENT_ID = /^[A-Za-z0-9_-]{1,80}$/;
export function createUniquePageId(pages, candidate) {
  if (typeof candidate !== "string" || !COMPONENT_ID.test(candidate)) {
    throw new TypeError("A safe page ID is required.");
  }
  const usedIds = new Set((Array.isArray(pages) ? pages : [])
    .filter(page => page && typeof page.id === "string")
    .map(page => page.id));
  if (!usedIds.has(candidate)) return candidate;
  const base = candidate.slice(0, 70);
  let suffix = 2;
  let uniqueId = `${base}-${suffix}`;
  while (usedIds.has(uniqueId)) {
    suffix += 1;
    uniqueId = `${base}-${suffix}`;
  }
  return uniqueId;
}


export function createUniqueSectionId(sections, candidate) {
  if (typeof candidate !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(candidate)) {
    throw new TypeError("A safe section ID is required.");
  }
  const usedIds = new Set((Array.isArray(sections) ? sections : [])
    .filter(section => section && typeof section.id === "string")
    .map(section => section.id));
  if (!usedIds.has(candidate)) return candidate;
  const base = candidate.slice(0, 70);
  let suffix = 2;
  let uniqueId = `${base}-${suffix}`;
  while (usedIds.has(uniqueId)) {
    suffix += 1;
    uniqueId = `${base}-${suffix}`;
  }
  return uniqueId;
}


export function createUniqueReusableComponentId(components, candidate) {
  if (typeof candidate !== "string" || !COMPONENT_ID.test(candidate)) {
    throw new TypeError("A safe reusable component ID is required.");
  }
  const usedIds = new Set((Array.isArray(components) ? components : [])
    .filter(component => component && typeof component.id === "string")
    .map(component => component.id));
  if (!usedIds.has(candidate)) return candidate;
  const base = candidate.slice(0, 70);
  let suffix = 2;
  let uniqueId = `${base}-${suffix}`;
  while (usedIds.has(uniqueId)) {
    suffix += 1;
    uniqueId = `${base}-${suffix}`;
  }
  return uniqueId;
}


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
  const sourcePage = website.pages.find(page => page?.id === pageId);
  if (!sourcePage || !Array.isArray(sourcePage.sections)) return website;
  const sourceSection = sourcePage.sections.find(section => section?.id === sectionId);
  if (!sourceSection) return website;
  const linkedId = sourceSection.linkedComponentId || "";
  const library = Array.isArray(website.reusableComponents) ? website.reusableComponents : [];
  const hasLibrarySource = Boolean(linkedId && library.some(component => component?.id === linkedId));
  // A stale/dangling link must not fan edits out to unrelated orphan instances.
  const activeLinkedId = hasLibrarySource ? linkedId : "";
  // Section edits must never mutate the section identity or its link relationship.
  const safeChanges = { ...changes };
  delete safeChanges.id;
  delete safeChanges.linkedComponentId;
  const pages = website.pages.map(page => ({
    ...page,
    sections: Array.isArray(page?.sections) ? page.sections.map(section => {
      const isSourceInstance = page?.id === pageId && section?.id === sectionId;
      const isLinkedInstance = Boolean(activeLinkedId && section?.linkedComponentId === activeLinkedId);
      const shouldUpdate = isSourceInstance || isLinkedInstance;
      return shouldUpdate ? { ...section, ...safeChanges, id: section.id } : section;
    }) : page?.sections
  }));
  if (!hasLibrarySource) return { ...website, pages };
  const reusableComponents = library.map(component => {
    if (component?.id !== linkedId || !component.section || typeof component.section !== "object" || Array.isArray(component.section)) {
      return component;
    }
    const section = { ...component.section, ...safeChanges, id: component.section.id };
    // The library definition is the detached source template, not a page instance.
    // Remove the relationship property entirely rather than retaining an own key
    // whose value is undefined (which can leak into object inspection/serialization).
    delete section.linkedComponentId;
    return { ...component, section };
  });
  return { ...website, pages, reusableComponents };
}

export function removeReusableComponentAndDetach(website, componentId) {
  if (!website || typeof website !== "object") return website;
  return {
    ...website,
    reusableComponents: (Array.isArray(website.reusableComponents) ? website.reusableComponents : []).filter(component => component?.id !== componentId),
    pages: (Array.isArray(website.pages) ? website.pages : []).map(page => ({
      ...page,
      sections: (Array.isArray(page?.sections) ? page.sections : []).map(section =>
        section?.linkedComponentId === componentId
          ? { ...section, linkedComponentId: "" }
          : section
      )
    }))
  };
}

export function detachReusableComponentInstance(website, pageId, sectionId) {
  if (!website || typeof website !== "object" || !Array.isArray(website.pages)) return website;
  let detached = false;
  const pages = website.pages.map(page => {
    if (page.id !== pageId || !Array.isArray(page.sections)) return page;
    return {
      ...page,
      sections: page.sections.map(section => {
        if (section.id !== sectionId || !section.linkedComponentId) return section;
        detached = true;
        return { ...section, linkedComponentId: "" };
      })
    };
  });
  return detached ? { ...website, pages } : website;
}
