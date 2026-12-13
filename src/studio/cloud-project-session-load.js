/**
 * Load a cloud project only with an Owner Key already verified for this exact
 * project in the current in-memory browser session.
 *
 * The returned editor project deliberately contains no Owner Key so ordinary
 * project state/autosave cannot re-persist the re-entered credential.
 */
export async function loadCloudProjectWithSessionCredential({
  projectId,
  getCredential,
  loadProject,
  normalizeProject,
  currentWebsite
} = {}) {
  if (typeof projectId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)) {
    throw new TypeError("A valid Website project ID is required.");
  }
  if (typeof getCredential !== "function" ||
      typeof loadProject !== "function" ||
      typeof normalizeProject !== "function") {
    throw new TypeError("Verified session credential, cloud loader and project normalizer are required.");
  }
  const ownerKey = getCredential(projectId);
  if (typeof ownerKey !== "string" || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
    throw new Error("Verify this Website Owner Key for the current browser session before opening the cloud project.");
  }
  const data = await loadProject(projectId, ownerKey);
  if (!data || data.success !== true || !data.project || typeof data.project !== "object") {
    throw new Error("The cloud project response was invalid. Your current editor project was not changed.");
  }
  const normalized = normalizeProject({
    ...data.project,
    projectId,
    ownerKey: ""
  }, currentWebsite);
  // Some normalizers preserve a fallback Owner Key from the previously open
  // project. Force the result to remain credential-free after normalization.
  const project = { ...normalized, ownerKey: "" };
  return { data, project };
}
