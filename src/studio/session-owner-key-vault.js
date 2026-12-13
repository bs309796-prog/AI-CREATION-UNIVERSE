const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

// Deliberately module-memory-only: never write Owner Keys to localStorage,
// sessionStorage, IndexedDB, cookies, URLs, logs, or exported project data.
const sessionOwnerKeys = new Map();

export function isValidOwnerIdentity(projectId, ownerKey) {
  return typeof projectId === "string" &&
    PROJECT_ID_PATTERN.test(projectId) &&
    typeof ownerKey === "string" &&
    OWNER_KEY_PATTERN.test(ownerKey);
}

export function rememberSessionOwnerKey(projectId, ownerKey) {
  if (!isValidOwnerIdentity(projectId, ownerKey)) return false;
  sessionOwnerKeys.set(projectId, ownerKey);
  return true;
}

export function getSessionOwnerKey(projectId) {
  if (typeof projectId !== "string" || !PROJECT_ID_PATTERN.test(projectId)) return "";
  return sessionOwnerKeys.get(projectId) || "";
}

export function forgetSessionOwnerKey(projectId) {
  if (typeof projectId !== "string") return false;
  return sessionOwnerKeys.delete(projectId);
}

export function clearSessionOwnerKeys() {
  sessionOwnerKeys.clear();
}

// Removes credential fields recursively from a persistence/export snapshot.
// The input is not mutated; arrays and plain JSON objects are copied.
export function stripOwnerKeysForPersistence(value) {
  if (Array.isArray(value)) {
    return value.map(stripOwnerKeysForPersistence);
  }
  if (!value || typeof value !== "object") return value;
  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key === "ownerKey") continue;
    clean[key] = stripOwnerKeysForPersistence(entry);
  }
  return clean;
}

export function restoreSessionOwnerKey(project) {
  if (!project || typeof project !== "object" || Array.isArray(project)) return project;
  const ownerKey = getSessionOwnerKey(project.projectId);
  return ownerKey ? { ...project, ownerKey } : { ...project, ownerKey: "" };
}
