export function toggleWebsiteStudioSectionSelection(currentSelection, sectionId, activeSectionId) {
  const selection = Array.isArray(currentSelection) ? currentSelection : [];
  const wasSelected = selection.includes(sectionId);
  const selectedSectionIds = wasSelected
    ? selection.filter(id => id !== sectionId)
    : [...selection, sectionId];
  const nextActiveSectionId = wasSelected
    ? (activeSectionId !== sectionId && selectedSectionIds.includes(activeSectionId)
      ? activeSectionId
      : selectedSectionIds[selectedSectionIds.length - 1] || null)
    : sectionId;

  return { selectedSectionIds, activeSectionId: nextActiveSectionId };
}
