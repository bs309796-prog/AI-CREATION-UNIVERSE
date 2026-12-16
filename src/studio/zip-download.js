// Start a Blob download using a temporary, attached anchor. Keep the object URL
// alive long enough for mobile browsers to finish handing the download to storage.
export function triggerBlobDownload(blob, filename, {
  documentRef = globalThis.document,
  urlApi = globalThis.URL,
  schedule = globalThis.setTimeout.bind(globalThis),
  revokeDelayMs = 60000
} = {}) {
  const objectUrl = urlApi.createObjectURL(blob);
  let anchor = null;
  let attached = false;

  try {
    anchor = documentRef.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = "none";
    documentRef.body.appendChild(anchor);
    attached = true;
    anchor.click();
    return objectUrl;
  } finally {
    if (attached) anchor.remove();
    try {
      schedule(() => urlApi.revokeObjectURL(objectUrl), revokeDelayMs);
    } catch {
      // If scheduling is unavailable, do not leak the temporary object URL.
      urlApi.revokeObjectURL(objectUrl);
    }
  }
}
