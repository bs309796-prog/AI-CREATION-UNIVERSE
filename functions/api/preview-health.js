import { previewDatabaseIsolated } from "./_contact.js";

export async function onRequestGet({ request, env }) {
  let hostname = "";
  try { hostname = new URL(request.url).hostname.toLowerCase(); } catch { /* invalid request URL */ }
  const preview = hostname !== "ai-creation-universe.pages.dev" && (
    hostname.endsWith(".ai-creation-universe.pages.dev") ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1"
  );
  const databaseAvailable = Boolean(env?.DB && typeof env.DB.prepare === "function");
  const isolated = previewDatabaseIsolated(request, env);
  const ready = databaseAvailable && isolated;

  return Response.json({
    success: ready,
    preview,
    databaseAvailable,
    previewDatabaseIsolated: isolated
  }, {
    status: ready ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
