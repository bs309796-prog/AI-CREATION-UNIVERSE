const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;
const MAX_DIRECTORY_ENTRIES = 50;

/**
 * Normalize the device-local cloud-project directory.
 * Only non-secret project metadata is persisted; legacy Owner Keys are discarded.
 */
export function normalizeCloudProjectDirectory(value, safePublishedUrl = input => input) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const entries = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item.projectId !== "string" || !PROJECT_ID_PATTERN.test(item.projectId) ||
        seen.has(item.projectId)) continue;
    seen.add(item.projectId);
    const timestamp = typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt))
      ? item.updatedAt
      : new Date(0).toISOString();
    entries.push({
      projectId: item.projectId,
      projectName: typeof item.projectName === "string" ? item.projectName.slice(0, 80) : "Website Project",
      websiteName: typeof item.websiteName === "string" ? item.websiteName.slice(0, 100) : "Website",
      publishedUrl: safePublishedUrl(typeof item.publishedUrl === "string" ? item.publishedUrl : ""),
      updatedAt: timestamp
    });
    if (entries.length >= MAX_DIRECTORY_ENTRIES) break;
  }
  return entries;
}

export function upsertCloudProjectDirectory(entries, project, name, safePublishedUrl = input => input, now = new Date().toISOString()) {
  if (!project || typeof project !== "object" || typeof project.projectId !== "string" ||
      !PROJECT_ID_PATTERN.test(project.projectId)) {
    throw new TypeError("A valid Website project ID is required.");
  }
  const current = normalizeCloudProjectDirectory(entries, safePublishedUrl);
  const next = {
    projectId: project.projectId,
    projectName: String(name || project.name || "Website Project").slice(0, 80),
    websiteName: String(project.name || "Website").slice(0, 100),
    publishedUrl: safePublishedUrl(typeof project.publishedUrl === "string" ? project.publishedUrl : ""),
    updatedAt: Number.isFinite(Date.parse(now)) ? now : new Date(0).toISOString()
  };
  return [next, ...current.filter(item => item.projectId !== next.projectId)].slice(0, MAX_DIRECTORY_ENTRIES);
}
