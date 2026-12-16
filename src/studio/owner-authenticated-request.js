const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;
const CREDENTIAL_MODES = new Set(["body", "bearer", "both"]);

/**
 * Build one owner-authenticated same-origin JSON request without storing the
 * credential in project state. The caller must supply the session resolver;
 * this adapter never prompts, persists, logs, or guesses credentials.
 */
export function createOwnerAuthenticatedRequest({
  resolveCredential,
  fetchImpl = globalThis.fetch
} = {}) {
  if (typeof resolveCredential !== "function") {
    throw new TypeError("A project-scoped Owner Key resolver is required.");
  }
  if (typeof fetchImpl !== "function") {
    throw new TypeError("A fetch implementation is required.");
  }

  return async function ownerAuthenticatedRequest({
    url,
    projectId,
    body = {},
    headers = {},
    credentialMode = "body",
    ...fetchOptions
  } = {}) {
    if (typeof url !== "string" || !url.startsWith("/") || url.startsWith("//")) {
      throw new TypeError("An absolute same-origin API path is required.");
    }
    if (typeof projectId !== "string" || !PROJECT_ID_PATTERN.test(projectId)) {
      throw new TypeError("A valid Website project ID is required.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new TypeError("A JSON request body object is required.");
    }
    if (!CREDENTIAL_MODES.has(credentialMode)) {
      throw new TypeError("Unsupported Owner Key credential mode.");
    }

    const ownerKey = await resolveCredential(projectId);
    if (typeof ownerKey !== "string" || !OWNER_KEY_PATTERN.test(ownerKey)) {
      throw new Error("A verified Website Owner Key is required for this project.");
    }

    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has("Content-Type")) {
      requestHeaders.set("Content-Type", "application/json");
    }
    if (credentialMode === "bearer" || credentialMode === "both") {
      requestHeaders.set("Authorization", `Bearer ${ownerKey}`);
    }

    const requestBody = { ...body, projectId };
    if (credentialMode === "body" || credentialMode === "both") {
      requestBody.ownerKey = ownerKey;
    } else {
      delete requestBody.ownerKey;
    }

    return fetchImpl(url, {
      ...fetchOptions,
      method: fetchOptions.method || "POST",
      headers: requestHeaders,
      body: JSON.stringify(requestBody)
    });
  };
}
