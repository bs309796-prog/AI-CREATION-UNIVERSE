const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

// Module-scoped memory only: credentials are intentionally never written to
// localStorage, sessionStorage, IndexedDB, cookies, or browser URLs.
const ownerCredentials = new Map();

function normalizeProjectId(projectId) {
  if (typeof projectId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    throw new TypeError("A valid Website project ID is required.");
  }
  return projectId;
}

export function setOwnerCredential(projectId, ownerKey) {
  const id = normalizeProjectId(projectId);
  if (typeof ownerKey !== "string" || !OWNER_KEY_PATTERN.test(ownerKey)) {
    throw new TypeError("A valid private Website Owner Key is required.");
  }
  ownerCredentials.set(id, ownerKey);
  return true;
}

export function getOwnerCredential(projectId) {
  const id = normalizeProjectId(projectId);
  return ownerCredentials.get(id) || "";
}

export function clearOwnerCredential(projectId) {
  const id = normalizeProjectId(projectId);
  return ownerCredentials.delete(id);
}

export function clearAllOwnerCredentials() {
  ownerCredentials.clear();
}

export function hasOwnerCredential(projectId) {
  return getOwnerCredential(projectId) !== "";
}
