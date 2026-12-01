import {
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "./api/_contact.js";

export async function onRequest({ request, env, next }) {
  const pathname = new URL(request.url).pathname;
  if (pathname.startsWith("/api/") && !previewDatabaseIsolated(request, env)) {
    return Response.json(previewDatabaseIsolationError(), {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }
  return next();
}
