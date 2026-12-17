/**
 * Clear Website Studio's in-memory Owner Keys whenever the platform identity
 * changes. Token refreshes and other events for the same account keep the
 * current project session intact; sign-out and account switching clear it.
 */
export function clearOwnerCredentialsOnPlatformSessionChange(previousUserId, nextUserId, clearAll) {
  if (typeof clearAll !== "function") {
    throw new TypeError("A credential-clear function is required.");
  }
  const previous = typeof previousUserId === "string" && previousUserId ? previousUserId : null;
  const next = typeof nextUserId === "string" && nextUserId ? nextUserId : null;
  if (previous !== next) clearAll();
  return next;
}
