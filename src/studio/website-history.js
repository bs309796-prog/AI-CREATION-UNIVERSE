export const WEBSITE_HISTORY_LIMIT = 50;

export function resetWebsiteHistory() {
  return { undoStack: [], redoStack: [] };
}

export function recordWebsiteHistoryChange(undoStack, redoStack, previousWebsite) {
  return {
    undoStack: [...(Array.isArray(undoStack) ? undoStack : []), previousWebsite]
      .filter(item => item !== null && item !== undefined)
      .slice(-WEBSITE_HISTORY_LIMIT),
    redoStack: []
  };
}

export function undoWebsiteHistory(undoStack, redoStack, currentWebsite) {
  const undo = Array.isArray(undoStack) ? undoStack : [];
  const redo = Array.isArray(redoStack) ? redoStack : [];
  if (!undo.length) {
    return { changed: false, website: currentWebsite, undoStack: undo, redoStack: redo };
  }
  return {
    changed: true,
    website: undo[undo.length - 1],
    undoStack: undo.slice(0, -1),
    redoStack: [...redo, currentWebsite].filter(item => item !== null && item !== undefined).slice(-WEBSITE_HISTORY_LIMIT)
  };
}

export function redoWebsiteHistory(undoStack, redoStack, currentWebsite) {
  const undo = Array.isArray(undoStack) ? undoStack : [];
  const redo = Array.isArray(redoStack) ? redoStack : [];
  if (!redo.length) {
    return { changed: false, website: currentWebsite, undoStack: undo, redoStack: redo };
  }
  return {
    changed: true,
    website: redo[redo.length - 1],
    undoStack: [...undo, currentWebsite].filter(item => item !== null && item !== undefined).slice(-WEBSITE_HISTORY_LIMIT),
    redoStack: redo.slice(0, -1)
  };
}

export function getWebsiteHistoryShortcut(event) {
  if (!event || (!event.ctrlKey && !event.metaKey) || event.altKey) return null;
  const key = String(event.key || "").toLowerCase();
  if (key !== "z" && key !== "y") return null;

  const target = event.target;
  const editable = target?.isContentEditable === true ||
    Boolean(target?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox']"));
  if (editable) return null;

  return key === "y" || event.shiftKey ? "redo" : "undo";
}
