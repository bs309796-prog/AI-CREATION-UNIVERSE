const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

/**
 * Verify an original Website Owner Key against the same-origin cloud API.
 * A credential is accepted only when the server explicitly verifies the exact
 * Project ID. This adapter never persists or logs the credential.
 */
export async function verifyOwnerCredential({ projectId, ownerKey, fetchImpl = globalThis.fetch } = {}) {
  if (typeof projectId !== "string" || !PROJECT_ID_PATTERN.test(projectId)) return false;
  if (typeof ownerKey !== "string" || !OWNER_KEY_PATTERN.test(ownerKey)) return false;
  if (typeof fetchImpl !== "function") return false;

  try {
    const response = await fetchImpl("/api/cloud-project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "verify_owner_key",
        projectId,
        ownerKey
      })
    });
    if (!response?.ok) return false;
    const data = await response.json();
    return data?.success === true &&
      data?.verified === true &&
      data?.projectId === projectId;
  } catch {
    return false;
  }
}
