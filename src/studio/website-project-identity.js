export function createWebsiteProjectId(cryptoApi = globalThis.crypto) {
  if (!cryptoApi || typeof cryptoApi.randomUUID !== "function") {
    throw new Error("Secure ID generation is unavailable in this browser.");
  }
  return cryptoApi.randomUUID();
}

export function createWebsiteOwnerKey(cryptoApi = globalThis.crypto) {
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") {
    throw new Error("Secure key generation is unavailable in this browser.");
  }
  const bytes = new Uint8Array(32);
  cryptoApi.getRandomValues(bytes);
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
