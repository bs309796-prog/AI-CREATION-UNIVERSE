import { getOwnerCredential, setOwnerCredential, clearOwnerCredential } from "./owner-credential-vault.js";
import { createOwnerCredentialResolver } from "./owner-credential-controller.js";
import { verifyOwnerCredential } from "./owner-credential-verifier.js";

/**
 * Verify an explicitly re-entered key and keep it only in the in-memory
 * Website Studio session vault. No browser persistence is performed here.
 */
export async function verifyAndCacheOwnerCredential(projectId, candidateKey, { fetchImpl } = {}) {
  const resolver = createOwnerCredentialResolver({
    getCached: getOwnerCredential,
    setCached: setOwnerCredential,
    clearCached: clearOwnerCredential,
    verify: (id, ownerKey) => verifyOwnerCredential({
      projectId: id,
      ownerKey,
      ...(fetchImpl ? { fetchImpl } : {})
    }),
    requestCredential: async () => candidateKey
  });
  return resolver(projectId);
}
