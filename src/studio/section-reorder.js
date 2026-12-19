export function reorderSectionById(sections, sectionId, targetIndex) {
  if (!Array.isArray(sections) || typeof sectionId !== "string" || !sectionId ||
      !Number.isInteger(targetIndex)) {
    return { sections, movedSection: null };
  }
  const sourceIndex = sections.findIndex(section => section?.id === sectionId);
  if (sourceIndex < 0 || sourceIndex >= sections.length ||
      targetIndex < 0 || targetIndex >= sections.length ||
      sourceIndex === targetIndex) {
    return { sections, movedSection: null };
  }
  const nextSections = [...sections];
  const [movedSection] = nextSections.splice(sourceIndex, 1);
  nextSections.splice(targetIndex, 0, movedSection);
  return { sections: nextSections, movedSection };
}
