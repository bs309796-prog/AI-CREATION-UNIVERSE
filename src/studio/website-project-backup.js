/**
 * Private Website Studio project backup serialization.
 * JSON backups intentionally preserve the complete project object, including
 * private identity and nested editor metadata. Never use this for public ZIPs.
 */
export const MAX_WEBSITE_PROJECT_BACKUP_BYTES = 10 * 1024 * 1024;
export const WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION = 1;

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
  // Backups created before schema versioning are treated as version 1.
  // Explicit versions must be supported; never silently import a newer schema.
  if (Object.hasOwn(project, "schemaVersion") &&
      project.schemaVersion !== WEBSITE_PROJECT_BACKUP_SCHEMA_VERSION) {
    throw new TypeError("This project backup uses an unsupported schema version.");
  }
  return project;
}
