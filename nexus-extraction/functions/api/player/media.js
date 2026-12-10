import { getPlayer, json } from "./_auth.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};

export async function onRequestPost({ request, env }) {
  try {
    if (!env.DB || !env.PROFILE_MEDIA) {
      return json({
        success: false,
        error: "Profile image storage is not configured yet."
      }, 503);
    }

    const player = await getPlayer(request, env.DB);
    if (!player) {
      return json({ success: false, error: "Player login required." }, 401);
    }

    const form = await request.formData();
    const asset = String(form.get("asset") || "");
    const file = form.get("file");

    if (!["avatar", "cover"].includes(asset) ||
        !file || typeof file.arrayBuffer !== "function") {
      return json({ success: false, error: "Choose a valid profile image." }, 400);
    }

    if (!TYPES[file.type] || file.size < 1 || file.size > MAX_FILE_SIZE) {
      return json({
        success: false,
        error: "Only JPG, PNG, WEBP or GIF images up to 5 MB are allowed."
      }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const isValid =
      (file.type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8) ||
      (file.type === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) ||
      (file.type === "image/webp" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") ||
      (file.type === "image/gif" && String.fromCharCode(...bytes.slice(0, 3)) === "GIF");

    if (!isValid) {
      return json({ success: false, error: "The selected file is not a valid image." }, 400);
    }

    const key = asset === "avatar"
      ? `players/${player.id}/avatar`
      : `players/${player.id}/cover`;

    await env.PROFILE_MEDIA.put(key, bytes, {
      metadata: {
        playerId: String(player.id),
        asset,
        contentType: file.type
      }
    });

    if (asset === "avatar") {
      await env.DB.prepare(
        "UPDATE players SET avatar_url = ? WHERE id = ?"
      ).bind(key, player.id).run();
    }

    return json({
      success: true,
      message: asset === "avatar"
        ? "Profile picture updated successfully."
        : "Cover image updated successfully."
    });
  } catch (error) {
    console.error("PLAYER_MEDIA_UPLOAD_ERROR:", error?.message || error);
    return json({ success: false, error: "Image upload failed. Please try again." }, 500);
  }
}

export async function onRequestGet({ request, env }) {
  try {
    if (!env.DB || !env.PROFILE_MEDIA) {
      return new Response("Profile image storage is not configured.", { status: 503 });
    }

    const player = await getPlayer(request, env.DB);
    if (!player) return new Response("Unauthorized", { status: 401 });

    const asset = new URL(request.url).searchParams.get("asset");
    if (!["avatar", "cover"].includes(asset)) {
      return new Response("Not found", { status: 404 });
    }

    const key = asset === "avatar"
      ? player.avatar_url
      : `players/${player.id}/cover`;

    if (!key) return new Response("Not found", { status: 404 });

    const object = await env.PROFILE_MEDIA.getWithMetadata(key, { type: "arrayBuffer" });
    if (!object?.value) return new Response("Not found", { status: 404 });

    const headers = new Headers();
    headers.set("Content-Type", object.metadata?.contentType || "application/octet-stream");
    headers.set("Cache-Control", "private, max-age=300");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(object.value, { headers });
  } catch {
    return new Response("Could not load image.", { status: 500 });
  }
}
