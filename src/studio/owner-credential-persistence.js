/**
 * Safe projections for Website Studio browser persistence.
 *
 * These helpers deliberately remove the private Owner Key from records that
 * may be written to localStorage. They do not mutate the caller's project,
 * and they do not alter explicit owner-controlled backup/export artifacts.
 */
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value);
}

export function stripOwnerCredential(project) {
  if (!asRecord(project)) throw new TypeError("A Website project object is required.");
  const { ownerKey: _privateOwnerKey, ...safeProject } = project;
  return safeProject;
}

export function stripCloudProjectCredentials(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.filter(asRecord).map(entry => {
    const { ownerKey: _privateOwnerKey, ...safeEntry } = entry;
    return safeEntry;
  });
}

export function stripVersionHistoryCredentials(history) {
  if (!Array.isArray(history)) return [];
  return history.filter(asRecord).map(entry => ({
    ...entry,
    ...(asRecord(entry.project) ? { project: stripOwnerCredential(entry.project) } : {})
  }));
}

export function stripSavedProjectCredentials(projects) {
  if (!asRecord(projects)) return {};
  return Object.fromEntries(Object.entries(projects).map(([name, project]) => [
    name,
    asRecord(project) ? stripOwnerCredential(project) : project
  ]));
}
