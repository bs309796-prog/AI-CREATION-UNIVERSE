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
      SELECT DISTINCT
        m.id,
        m.tournament_id,
        m.round_name,
        m.match_number,
        m.scheduled_at,
        m.match_status,
        m.room_id,
        t.title AS tournament_title,
        t.game_name
      FROM matches m
      INNER JOIN tournaments t
        ON t.id = m.tournament_id
      LEFT JOIN tournament_players tp
        ON tp.tournament_id = t.id
       AND tp.player_id = ?
       AND LOWER(tp.registration_status) = 'approved'
      LEFT JOIN team_members tmem
        ON tmem.player_id = ?
      LEFT JOIN teams tm
        ON tm.id = tmem.team_id
       AND tm.tournament_id = t.id
      WHERE tp.player_id IS NOT NULL
         OR tm.id IS NOT NULL
      ORDER BY
        CASE m.match_status
          WHEN 'live' THEN 1
          WHEN 'scheduled' THEN 2
          WHEN 'completed' THEN 3
          ELSE 4
        END,
        m.scheduled_at ASC,
        m.id DESC
      LIMIT 200
    `).bind(player.id, player.id).all();

    return json({
      success: true,
      matches: result.results || []
    });
  } catch (error) {
    console.error("PLAYER_MATCHES_ERROR:", error?.message || error);
    return json({
      success: false,
      error: "Could not load your matches."
    }, 500);
  }
}
