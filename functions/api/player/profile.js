import { getPlayer, json, publicPlayer } from "./_auth.js";

export async function onRequestPatch({ request, env }) {
  try {
    if (!env.DB) {
      return json({ success: false, error: "Database unavailable." }, 500);
    }

    const player = await getPlayer(request, env.DB);
    if (!player) {
      return json({ success: false, error: "Player login required." }, 401);
    }

    const body = await request.json();
    const displayName = String(body.displayName || "").trim();
    const gamingUsername = String(body.gamingUsername || "").trim();
    const gameName = String(body.gameName || "").trim();
    const mobileNumber = String(body.mobileNumber || "").trim();
    const bio = String(body.bio || "").trim();

    if (!displayName) {
      return json({ success: false, error: "Name is required." }, 400);
    }

    if (
      displayName.length > 100 ||
      gamingUsername.length > 50 ||
      gameName.length > 80 ||
      mobileNumber.length > 20 ||
      bio.length > 300
    ) {
      return json({ success: false, error: "One or more fields are too long." }, 400);
    }

    await env.DB.prepare(`
      UPDATE players
      SET display_name = ?,
          gaming_username = ?,
          game_name = ?,
          mobile_number = ?,
          bio = ?
      WHERE id = ?
    `).bind(
      displayName,
      gamingUsername || null,
      gameName || null,
      mobileNumber || null,
      bio || null,
      player.id
    ).run();

    const updated = await env.DB.prepare(`
      SELECT id, display_name, email, gaming_username, game_name,
             mobile_number, avatar_url, bio
      FROM players
      WHERE id = ?
      LIMIT 1
    `).bind(player.id).first();

    return json({
      success: true,
      message: "Profile updated successfully.",
      player: publicPlayer(updated)
    });
  } catch (error) {
    console.error("PLAYER_PROFILE_UPDATE_ERROR:", error?.message || error);
    return json({ success: false, error: "Could not update profile." }, 500);
  }
}
