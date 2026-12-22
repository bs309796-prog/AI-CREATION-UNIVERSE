/**
 * Private Website Studio project backup serialization.
 * JSON backups intentionally preserve the complete project object, including
 * private identity and nested editor metadata. Never use this for public ZIPs.
 */
export function serializeWebsiteProjectBackup(project) {
  if (!project || typeof project !== "object" || Array.isArray(project)) {
    throw new TypeError("A website project object is required.");
  }
  const serialized = JSON.stringify(project, null, 2);
  if (typeof serialized !== "string") {
    throw new TypeError("The website project could not be serialized.");
  }
  return serialized;
}

export function parseWebsiteProjectBackup(serialized) {
  if (typeof serialized !== "string") {
    throw new TypeError("A JSON backup must be provided as text.");
  }
  const project = JSON.parse(serialized);
  if (!project || typeof project !== "object" || Array.isArray(project)) {
    throw new TypeError("The JSON backup must contain a project object.");
  }
  return project;
}
