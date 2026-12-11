export function normalizeBoundedIntegerDraft(draft, min, max) {
  if (typeof draft !== "string" || draft.trim() === "") return null;
  const parsed = Number(draft);
  if (!Number.isFinite(parsed) || !Number.isFinite(min) || !Number.isFinite(max) || min > max) return null;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}
