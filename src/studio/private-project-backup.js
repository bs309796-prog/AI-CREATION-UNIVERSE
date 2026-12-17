const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

export function validatePrivateProjectBackupIdentity(rawProject) {
  if (!rawProject || typeof rawProject !== "object" || Array.isArray(rawProject) ||
      typeof rawProject.projectId !== "string" ||
      !PROJECT_ID_PATTERN.test(rawProject.projectId) ||
      typeof rawProject.ownerKey !== "string" ||
      !OWNER_KEY_PATTERN.test(rawProject.ownerKey)) {
    throw new Error("This backup is missing its original Website ID or private Owner Key. No replacement key was created.");
  }

  return {
    projectId: rawProject.projectId,
    ownerKey: rawProject.ownerKey
  };
}
