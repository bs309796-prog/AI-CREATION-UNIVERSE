const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

function assertProjectId(projectId) {
  if (typeof projectId !== "string" || !PROJECT_ID_PATTERN.test(projectId)) {
    throw new TypeError("A valid Website project ID is required.");
  }
  return projectId;
}

function isOwnerKey(value) {
  return typeof value === "string" && OWNER_KEY_PATTERN.test(value);
}

/**
 * Create one session-scoped credential resolver for Website Studio.
 *
 * The resolver never persists credentials. The caller supplies the in-memory
 * vault and the project-specific server verification / re-entry callbacks.
 * A candidate is cached only after the verifier explicitly returns true.
 */
export function createOwnerCredentialResolver({
  getCached,
  setCached,
  clearCached,
  verify,
  requestCredential
} = {}) {
  if (typeof getCached !== "function" ||
      typeof setCached !== "function" ||
      typeof clearCached !== "function" ||
      typeof verify !== "function" ||
      typeof requestCredential !== "function") {
    throw new TypeError("Owner credential resolver requires vault, verification and re-entry callbacks.");
  }

  return async function resolveOwnerCredential(projectId, { candidateKey } = {}) {
    const id = assertProjectId(projectId);
    const cached = getCached(id);

    if (isOwnerKey(cached)) return cached;
    if (cached) clearCached(id);

    const supplied = candidateKey === undefined
      ? await requestCredential(id)
      : candidateKey;

    if (!isOwnerKey(supplied)) {
      throw new Error("A valid original Website Owner Key is required. No replacement key was created.");
    }

    let verified = false;
    try {
      verified = await verify(id, supplied);
    } catch {
      throw new Error("Website Owner Key verification could not be completed. The key was not saved to this session.");
    }

    if (verified !== true) {
      throw new Error("Website Owner Key was not verified for this project. The key was not saved to this session.");
    }

    setCached(id, supplied);
    return supplied;
  };
}
