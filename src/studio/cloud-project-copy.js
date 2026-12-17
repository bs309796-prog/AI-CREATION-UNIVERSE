const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

export function createCloudProjectCopy(source, { projectId, ownerKey } = {}) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    throw new TypeError("A Website project is required to create a cloud copy.");
  }
  if (!UUID_V4_PATTERN.test(String(projectId || ""))) {
    throw new TypeError("A new secure Website ID is required for a cloud copy.");
  }
  if (!OWNER_KEY_PATTERN.test(String(ownerKey || ""))) {
    throw new TypeError("A new private Owner Key is required for a cloud copy.");
  }

  return {
    ...source,
    projectId,
    ownerKey,
    name: `${String(source.name || "Website").slice(0, 100)} Copy`,
    publishedUrl: "",
    hostingProvider: "pages",
    customDomain: null,
    sharedDomain: null
  };
}
