import { CURRENT_WEBSITE_STORAGE_KEY } from "./website-autosave.js";
import {
  stripCloudProjectCredentials,
  stripOwnerCredential,
  stripSavedProjectCredentials,
  stripVersionHistoryCredentials
} from "./owner-credential-persistence.js";

export { CURRENT_WEBSITE_STORAGE_KEY };

export const SAVED_WEBSITE_PROJECTS_KEY = "acu-website-projects";
export const CLOUD_PROJECT_INDEX_KEY = "acu-website-cloud-project-index";
export const LOCAL_VERSION_HISTORY_PREFIX = "acu-website-history-";

function parseJson(raw, key) {
  try { return JSON.parse(raw); } catch {
    throw new Error(`Cannot migrate "${key}": stored JSON is malformed. Original data was left untouched.`);
  }
}

function requireRecord(value, key, description) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Cannot migrate "${key}": ${description} has an invalid structure. Original data was left untouched.`);
  }
  return value;
}

function requireProjectId(record, key) {
  const id = record?.projectId;
  if (typeof id !== "string" || !id.trim()) {
    throw new Error(`Cannot migrate "${key}": a project record has no valid project ID.`);
  }
  return id;
}

function uniqueProjectIds(records, key) {
  const seen = new Set();
  for (const record of records) {
    const id = requireProjectId(record, key);
    if (seen.has(id)) {
      throw new Error(`Cannot migrate "${key}": duplicate project ID "${id}" needs manual review.`);
    }
    seen.add(id);
  }
}

function transformCurrentProject(raw, key) {
  const project = requireRecord(parseJson(raw, key), key, "current project");
  requireProjectId(project, key);
  return JSON.stringify(stripOwnerCredential(project));
}

function transformSavedProjects(raw, key) {
  const projects = requireRecord(parseJson(raw, key), key, "saved-project collection");
  const values = Object.values(projects);
  for (const project of values) requireRecord(project, key, "saved project");
  uniqueProjectIds(values, key);
  return JSON.stringify(stripSavedProjectCredentials(projects));
}

function transformCloudIndex(raw, key) {
  const entries = parseJson(raw, key);
  if (!Array.isArray(entries) || entries.some(entry =>
    !entry || typeof entry !== "object" || Array.isArray(entry))) {
    throw new Error(`Cannot migrate "${key}": cloud-project index is malformed. Original data was left untouched.`);
  }
  uniqueProjectIds(entries, key);
  return JSON.stringify(stripCloudProjectCredentials(entries));
}

function transformHistory(raw, key) {
  const history = parseJson(raw, key);
  if (!Array.isArray(history) || history.some(entry =>
    !entry || typeof entry !== "object" || Array.isArray(entry) ||
    !entry.project || typeof entry.project !== "object" || Array.isArray(entry.project))) {
    throw new Error(`Cannot migrate "${key}": version history contains an invalid entry. Original data was left untouched.`);
  }
  const projectIds = new Set(history.map(entry => requireProjectId(entry.project, key)));
  if (projectIds.size > 1) {
    throw new Error(`Cannot migrate "${key}": history entries refer to conflicting project IDs. Original data was left untouched.`);
  }
  return JSON.stringify(stripVersionHistoryCredentials(history));
}

/**
 * Discovers only the known Website Studio persistence keys. It never scans
 * or rewrites unrelated localStorage entries. Every transform validates the
 * complete payload before the transaction helper writes its recovery journal.
 */
export function createWebsiteOwnerStorageMigrationEntries(storage) {
  if (!storage || typeof storage.getItem !== "function" ||
      typeof storage.key !== "function" || !Number.isInteger(storage.length)) {
    throw new TypeError("A browser Storage-compatible object is required.");
  }
  const keys = new Set();
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (typeof key === "string") keys.add(key);
  }

  const entries = [];
  if (keys.has(CURRENT_WEBSITE_STORAGE_KEY)) {
    entries.push({ key: CURRENT_WEBSITE_STORAGE_KEY, transform: raw => transformCurrentProject(raw, CURRENT_WEBSITE_STORAGE_KEY) });
  }
  if (keys.has(SAVED_WEBSITE_PROJECTS_KEY)) {
    entries.push({ key: SAVED_WEBSITE_PROJECTS_KEY, transform: raw => transformSavedProjects(raw, SAVED_WEBSITE_PROJECTS_KEY) });
  }
  if (keys.has(CLOUD_PROJECT_INDEX_KEY)) {
    entries.push({ key: CLOUD_PROJECT_INDEX_KEY, transform: raw => transformCloudIndex(raw, CLOUD_PROJECT_INDEX_KEY) });
  }
  for (const key of [...keys].filter(value => value.startsWith(LOCAL_VERSION_HISTORY_PREFIX)).sort()) {
    entries.push({ key, transform: raw => transformHistory(raw, key) });
  }
  return entries;
}
