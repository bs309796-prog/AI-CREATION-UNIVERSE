import { getPlayer, json } from "./_auth.js";

export async function onRequestGet({ request, env }) {
  try {
    if (!env.DB) {
      return json({ success: false, error: "Database unavailable." }, 500);
    }

    const player = await getPlayer(request, env.DB);

    if (!player) {
      return json({ success: false, error: "Player login required." }, 401);
    }

    const result = await env.DB.prepare(`
      SELECT
        t.id,
        t.title,
        t.game_name,
        t.game_mode,
        t.description,
        t.entry_fee_paise,
        t.prize_pool_paise,
        t.max_participants,
        t.starts_at,
        t.registration_status AS tournament_registration_status,
        t.tournament_status,
        tp.registration_status,
        tp.created_at AS joined_at
      FROM tournament_players tp
      JOIN tournaments t ON t.id = tp.tournament_id
      WHERE tp.player_id = ?
        AND tp.registration_status != 'rejected'
      ORDER BY
        CASE t.tournament_status
          WHEN 'upcoming' THEN 1
          WHEN 'live' THEN 2
          ELSE 3
        END,
        t.starts_at ASC
      LIMIT 100
    `).bind(player.id).all();

    return json({
      success: true,
      tournaments: result.results || []
    });
  } catch (error) {
    console.error("PLAYER_TOURNAMENTS_ERROR:", error?.message || error);
    return json({
      success: false,
      error: "Could not load your tournament registrations."
    }, 500);
  }
}
