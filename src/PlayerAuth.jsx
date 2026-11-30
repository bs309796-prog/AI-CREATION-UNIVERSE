
import React from "react";
import {
  UserCircle, LogIn, UserPlus, LogOut, RefreshCw,
  Trophy, Users, Gamepad2, Copy, CalendarDays,
  ShieldCheck, ArrowRight, Plus, Swords, Medal, Camera, ImagePlus, Pencil
} from "lucide-react";

export default function PlayerAuth({ onBack }) {
  const [mode, setMode] = React.useState("login");
  const [tab, setTab] = React.useState("overview");
  const [player, setPlayer] = React.useState(null);
  const [tournaments, setTournaments] = React.useState([]);
  const [myTournaments, setMyTournaments] = React.useState([]);
  const [matches, setMatches] = React.useState([]);
  const [teams, setTeams] = React.useState([]);
  const [leaderboard, setLeaderboard] = React.useState([]);
  const [form, setForm] = React.useState({
    displayName: "",
    email: "",
    password: "",
    gamingUsername: "",
    gameName: "",
    mobileNumber: ""
  });
  const [teamName, setTeamName] = React.useState({});
  const [inviteCode, setInviteCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [mediaLoading, setMediaLoading] = React.useState("");
  const [mediaVersion, setMediaVersion] = React.useState(Date.now());
  const [profileForm, setProfileForm] = React.useState({
    displayName: "",
    gamingUsername: "",
    gameName: "",
    mobileNumber: "",
    bio: ""
  });

  const update = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/player/me", {
        credentials: "same-origin",
        cache: "no-store"
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setPlayer(null);
        setLeaderboard([]);
        return;
      }

      setPlayer(data.player);
      setProfileForm({
        displayName: data.player.displayName || "",
        gamingUsername: data.player.gamingUsername || "",
        gameName: data.player.gameName || "",
        mobileNumber: data.player.mobileNumber || "",
        bio: data.player.bio || ""
      });

      const [tournamentResponse, myTournamentResponse, teamResponse, leaderboardResponse, matchResponse] =
        await Promise.all([
          fetch("/api/tournaments", { cache: "no-store" }),
          fetch("/api/player/tournaments", {
            credentials: "same-origin",
            cache: "no-store"
          }),
          fetch("/api/teams", {
            credentials: "same-origin",
            cache: "no-store"
          }),
          fetch("/api/leaderboard", {
            cache: "no-store"
          }).catch(() => null),
          fetch("/api/player/matches", {
            credentials: "same-origin",
            cache: "no-store"
          }).catch(() => null)
        ]);

      const tournamentData = await tournamentResponse.json();
      const myTournamentData = await myTournamentResponse.json();
      const teamData = await teamResponse.json();
      const matchData = matchResponse && matchResponse.ok
        ? await matchResponse.json().catch(() => null)
        : null;

      if (tournamentData.success) {
        setTournaments(tournamentData.tournaments || []);
      }

      if (myTournamentData.success) {
        setMyTournaments(myTournamentData.tournaments || []);
      } else {
        setMyTournaments([]);
      }

      if (teamData.success) {
        setTeams(teamData.teams || []);
      }

      setMatches(matchData?.success ? (matchData.matches || []) : []);

      if (leaderboardResponse && leaderboardResponse.ok) {
        try {
          const leaderboardData = await leaderboardResponse.json();
          if (leaderboardData.success) {
            setLeaderboard(leaderboardData.leaderboard || []);
          } else {
            setLeaderboard([]);
          }
        } catch {
          setLeaderboard([]);
        }
      } else {
        setLeaderboard([]);
      }
    } catch {
      setError("Dashboard load नहीं हो पाया। दोबारा कोशिश करें।");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    loadDashboard();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const endpoint = mode === "signup"
        ? "/api/player/signup"
        : "/api/player/login";

      const body = mode === "signup"
        ? form
        : { email: form.email, password: form.password };

      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Request failed.");
      }

      setPlayer(data.player);
      setForm({
        displayName: "",
        email: "",
        password: "",
        gamingUsername: "",
        gameName: "",
        mobileNumber: ""
      });
      setMessage(data.message || "Account ready.");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/player/logout", {
        method: "POST",
        credentials: "same-origin"
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      setPlayer(null);
      setTeams([]);
      setTournaments([]);
      setMyTournaments([]);
      setMatches([]);
      setLeaderboard([]);
      setMode("login");
      setTab("overview");
      setMessage("You have logged out.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function uploadProfileImage(file, asset) {
    if (!file) return;
    setError("");
    setMessage("");
    setMediaLoading(asset);
    try {
      const body = new FormData();
      body.append("asset", asset);
      body.append("file", file);
      const response = await fetch("/api/player/media", {
        method: "POST",
        credentials: "same-origin",
        body
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Image upload failed.");
      }
      setMediaVersion(Date.now());
      setMessage(data.message || "Image updated successfully.");
      await loadDashboard();
      setMediaVersion(Date.now());
    } catch (err) {
      setError(err.message);
    } finally {
      setMediaLoading("");
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/player/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm)
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Profile update failed.");
      }

      setPlayer(data.player);
      setProfileForm({
        displayName: data.player.displayName || "",
        gamingUsername: data.player.gamingUsername || "",
        gameName: data.player.gameName || "",
        mobileNumber: data.player.mobileNumber || "",
        bio: data.player.bio || ""
      });
      setMessage(data.message || "Profile updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function joinTournament(tournamentId) {
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/tournament-join", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tournamentId })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not join tournament.");
      }

      setMessage(data.message || "Registration submitted.");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTeam(tournamentId) {
    const name = (teamName[tournamentId] || "").trim();

    if (!name) {
      setError("पहले Team Name लिखें।");
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/teams", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId,
          teamName: name
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Team could not be created.");
      }

      setMessage(
        `Team ${data.team.teamName} created. Invite Code: ${data.team.inviteCode}`
      );
      setTeamName({ ...teamName, [tournamentId]: "" });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function joinTeam(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/team-join", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not join team.");
      }

      setMessage(data.message || "Team joined successfully.");
      setInviteCode("");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function copyCode(code) {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(code);
      setMessage("Invite Code copied.");
    } catch {
      setMessage(`Invite Code: ${code}`);
    }
  }

  const styles = {
    page: {
      color: "#f8fafc",
      padding: "22px",
      maxWidth: "1200px",
      margin: "auto"
    },
    card: {
      background: "linear-gradient(145deg, rgba(24,30,58,.96), rgba(11,17,37,.98))",
      border: "1px solid rgba(157,145,255,.24)",
      borderRadius: "18px",
      padding: "22px",
      boxShadow: "0 18px 45px rgba(0,0,0,.24), inset 0 1px rgba(255,255,255,.04)",
      marginBottom: "15px",
      minWidth: 0
    },
    input: {
      width: "100%",
      padding: "12px",
      margin: "7px 0",
      borderRadius: "8px",
      border: "1px solid rgba(157,145,255,.25)",
      background: "rgba(7,12,29,.92)",
      color: "white",
      boxSizing: "border-box"
    },
    button: {
      padding: "11px 15px",
      border: 0,
      borderRadius: "8px",
      background: "linear-gradient(105deg, #7654f6, #398ff4)",
      color: "white",
      boxShadow: "0 8px 22px rgba(104,91,255,.22)",
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "7px",
      margin: "5px 5px 5px 0"
    },
    muted: {
      color: "#a5b4c8",
      fontSize: "13px",
      lineHeight: 1.6
    }
  };

  const buttonStyle = (active) => ({
    ...styles.button,
    background: active ? "linear-gradient(105deg, #7654f6, #398ff4)" : "linear-gradient(145deg, rgba(43,51,88,.95), rgba(22,30,58,.98))"
  });

  const formatMoney = (paise) => {
    const amount = Number(paise || 0) / 100;
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  const formatDate = (date) => {
    if (!date) return "Date not announced";
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime())
      ? date
      : parsed.toLocaleString("en-IN");
  };

  const registered = myTournaments.filter(t =>
    ["upcoming", "live"].includes(t.tournament_status)
  );

  if (!player) {
    return (
      <section className="acu-player-page" style={styles.page}>
        <button style={buttonStyle(false)} onClick={onBack}>
          ← Back to Dashboard
        </button>

        <div style={{
          ...styles.card,
          maxWidth: "480px",
          margin: "30px auto"
        }}>
          <div style={{ textAlign: "center" }}>
            {mode === "signup"
              ? <UserPlus size={42} />
              : <LogIn size={42} />}
            <h2>
              {mode === "signup"
                ? "Create Player Account"
                : "Player Login"}
            </h2>
            <p style={styles.muted}>
              Access your Nexus Esports player dashboard.
            </p>
          </div>

          <form onSubmit={submit}>
            {mode === "signup" && (
              <>
                <input
                  style={styles.input}
                  name="displayName"
                  placeholder="Full Name"
                  value={form.displayName}
                  onChange={update}
                  required
                />
                <input
                  style={styles.input}
                  name="gamingUsername"
                  placeholder="Gaming Username (optional)"
                  value={form.gamingUsername}
                  onChange={update}
                />
                <input
                  style={styles.input}
                  name="gameName"
                  placeholder="Favourite Game (optional)"
                  value={form.gameName}
                  onChange={update}
                />
                <input
                  style={styles.input}
                  name="mobileNumber"
                  placeholder="Mobile Number (optional)"
                  value={form.mobileNumber}
                  onChange={update}
                />
              </>
            )}

            <input
              style={styles.input}
              type="email"
              name="email"
              placeholder="Email Address"
              value={form.email}
              onChange={update}
              required
            />

            <input
              style={styles.input}
              type="password"
              name="password"
              placeholder="Password (8–128 characters)"
              value={form.password}
              onChange={update}
              minLength={8}
              maxLength={128}
              required
            />

            {error && <p style={{ color: "#f87171" }}>{error}</p>}
            {message && <p style={{ color: "#4ade80" }}>{message}</p>}

            <button
              style={{ ...styles.button, width: "100%" }}
              type="submit"
              disabled={loading}
            >
              {loading ? "Please wait..." :
                mode === "signup" ? "Create Account" : "Login"}
            </button>
          </form>

          <button
            style={buttonStyle(false)}
            onClick={() => {
              setMode(mode === "signup" ? "login" : "signup");
              setError("");
              setMessage("");
            }}
          >
            {mode === "signup"
              ? "Already registered? Login"
              : "New Player? Create Account"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="acu-player-page acu-player-dashboard" style={styles.page}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "10px"
      }}>
        <div>
          <p style={styles.muted}>NEXUS ESPORTS</p>
          <h1 style={{ margin: "5px 0" }}>Player Dashboard</h1>
          <p style={styles.muted}>
            Welcome, {player.displayName}
          </p>
        </div>

        <div>
          <button
            style={buttonStyle(false)}
            onClick={() => setTab("profile")}
          >
            <Pencil size={16} /> Edit Profile
          </button>
          <button
            style={buttonStyle(false)}
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button style={buttonStyle(false)} onClick={logout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>

      <div style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "8px",
        margin: "18px 0"
      }}>
        {[
          ["overview", "Overview"],
          ["tournaments", "Tournaments"],
          ["matches", "My Matches"],
          ["teams", "My Teams"],
          ["leaderboard", "Leaderboard"],
          ["profile", "My Profile"]
        ].map(([value, label]) => (
          <button
            key={value}
            style={buttonStyle(tab === value)}
            onClick={() => setTab(value)}
          >
            {value === "leaderboard" && <Trophy size={16} />}
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div style={{
          ...styles.card,
          color: "#fca5a5",
          borderColor: "#7f1d1d"
        }}>
          {error}
        </div>
      )}

      {message && (
        <div style={{
          ...styles.card,
          color: "#86efac",
          overflowWrap: "anywhere"
        }}>
          {message}
        </div>
      )}

      {tab === "overview" && (
        <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
            gap: "12px"
          }}>
            <div style={styles.card}>
              <Trophy color="#c4b5fd" />
              <h2>{registered.length}</h2>
              <p style={styles.muted}>My Upcoming Tournaments</p>
            </div>
            <div style={styles.card}>
              <Users color="#60a5fa" />
              <h2>{teams.length}</h2>
              <p style={styles.muted}>My Teams</p>
            </div>
            <div style={styles.card}>
              <Gamepad2 color="#4ade80" />
              <h2>{tournaments.length}</h2>
              <p style={styles.muted}>Listed Tournaments</p>
            </div>
          </div>

          <div style={styles.card}>
            <h2><ShieldCheck size={20} /> Account Overview</h2>
            <p><strong>{player.displayName}</strong></p>
            <p style={styles.muted}>{player.email}</p>
            <button
              style={buttonStyle(false)}
              onClick={() => setTab("profile")}
            >
              <Pencil size={16} /> Edit Profile <ArrowRight size={16} />
            </button>
          </div>

          <div style={styles.card}>
            <h2><CalendarDays size={20} /> My Upcoming Tournaments</h2>
            {registered.slice(0, 4).map(t => (
              <div key={t.id} style={{
                borderTop: "1px solid #303951",
                padding: "12px 0"
              }}>
                <strong>{t.title}</strong>
                <p style={styles.muted}>
                  {t.game_name} · {t.game_mode}
                </p>
                <button
                  style={buttonStyle(false)}
                  onClick={() => setTab("tournaments")}
                >
                  View Tournament
                </button>
              </div>
            ))}
            {registered.length === 0 && (
              <p style={styles.muted}>No upcoming tournaments listed yet.</p>
            )}
          </div>
        </>
      )}

      {tab === "tournaments" && (
        <div style={styles.card}>
          <h2><Trophy size={22} /> Tournaments</h2>
          {tournaments.map(t => {
            const open =
              t.registration_status === "open" &&
              t.tournament_status === "upcoming";
            const myRegistration = myTournaments.find(
              item => Number(item.id) === Number(t.id)
            );

            const teamMode = ["duo", "squad"].includes(t.game_mode);

            return (
              <div key={t.id} style={{
                background: "#0e1425",
                border: "1px solid #303951",
                borderRadius: "12px",
                padding: "15px",
                margin: "12px 0"
              }}>
                <h3>{t.title}</h3>
                <p style={styles.muted}>
                  <Gamepad2 size={14} /> {t.game_name} · {t.game_mode}
                </p>
                <p style={styles.muted}>{t.description}</p>
                <p style={styles.muted}>
                  Entry: {formatMoney(t.entry_fee_paise)} ·
                  Prize: {formatMoney(t.prize_pool_paise)}
                </p>
                <p style={styles.muted}>
                  Players: {t.registered_players || 0}
                  {t.max_participants
                    ? ` / ${t.max_participants}`
                    : ""}
                </p>
                <p style={styles.muted}>
                  Starts: {formatDate(t.starts_at)}
                </p>
                <p style={styles.muted}>
                  Status: {t.tournament_status} ·
                  Registration: {t.registration_status}
                </p>

                {myRegistration ? (
                  <p style={{ ...styles.muted, color: "#86efac" }}>
                    Your registration: {myRegistration.registration_status}
                  </p>
                ) : open ? (
                  <button
                    style={styles.button}
                    onClick={() => joinTournament(t.id)}
                  >
                    <Trophy size={16} /> Join Tournament
                  </button>
                ) : null}

                {teamMode && open && (
                  <div style={{ marginTop: "12px" }}>
                    <input
                      style={styles.input}
                      placeholder="New Team Name"
                      value={teamName[t.id] || ""}
                      onChange={e =>
                        setTeamName({
                          ...teamName,
                          [t.id]: e.target.value
                        })
                      }
                    />
                    <button
                      style={buttonStyle(false)}
                      onClick={() => createTeam(t.id)}
                    >
                      <Plus size={16} /> Create Team
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {tournaments.length === 0 && (
            <p style={styles.muted}>No tournaments available right now.</p>
          )}
        </div>
      )}

      {tab === "matches" && (
        <div style={styles.card}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px"
          }}>
            <div>
              <h2><Swords size={22} /> My Matches</h2>
              <p style={styles.muted}>
                आपके approved tournaments के मैच, schedule और room details
              </p>
            </div>
            <button
              style={buttonStyle(false)}
              onClick={loadDashboard}
              disabled={loading}
            >
              <RefreshCw size={15} /> Refresh Matches
            </button>
          </div>

          {matches.length > 0 ? matches.map(match => (
            <article key={match.id} style={{
              background: "#0e1425",
              border: "1px solid #303951",
              borderRadius: "12px",
              padding: "15px",
              margin: "12px 0"
            }}>
              <h3>{match.tournament_title} — Match #{match.match_number}</h3>
              <p style={styles.muted}>
                {match.game_name} · {match.round_name || "Match"}
              </p>
              <p>
                Match Status: <strong style={{
                  color: match.match_status === "live" ? "#4ade80" :
                    match.match_status === "completed" ? "#c4b5fd" :
                    match.match_status === "cancelled" ? "#fca5a5" : "#fbbf24"
                }}>{match.match_status}</strong>
              </p>
              <p style={styles.muted}>
                Schedule: {formatDate(match.scheduled_at)}
              </p>
              <p style={styles.muted}>
                Room ID: {match.room_id || "Not announced yet"}
              </p>
            </article>
          )) : (
            <div style={{
              textAlign: "center",
              padding: "30px 15px",
              background: "#0e1425",
              borderRadius: "12px",
              marginTop: "15px"
            }}>
              <Swords size={38} color="#c4b5fd" />
              <h3>No Matches Yet</h3>
              <p style={styles.muted}>
                आपके approved tournament के मैच Admin द्वारा बनाए जाने पर यहाँ दिखाई देंगे।
              </p>
            </div>
          )}
        </div>
      )}

      {tab === "teams" && (
        <>
          <div style={styles.card}>
            <h2><Users size={22} /> My Teams</h2>

            {teams.map(team => (
              <div key={team.team_id} style={{
                background: "#0e1425",
                padding: "15px",
                borderRadius: "10px",
                margin: "12px 0"
              }}>
                <h3>{team.team_name}</h3>
                <p style={styles.muted}>
                  Tournament: {team.tournament_title}
                </p>
                <p style={styles.muted}>
                  Game: {team.game_name} · Mode: {team.game_mode}
                </p>
                <p style={styles.muted}>
                  Captain: <strong>{team.captain_name}</strong>
                </p>
                <p style={styles.muted}>
                  Members: {team.member_count} / {team.maximum_members}
                </p>
                <div style={{
                  margin: "12px 0",
                  padding: "12px",
                  borderRadius: "9px",
                  background: "#151b2e",
                  border: "1px solid #303951"
                }}>
                  <strong>Team Members</strong>
                  {(team.members || []).map(member => (
                    <div key={member.player_id} style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      flexWrap: "wrap",
                      padding: "9px 0",
                      borderBottom: "1px solid #303951"
                    }}>
                      <div>
                        <strong>{member.display_name}</strong>
                        <p style={styles.muted}>
                          {member.gaming_username || "Gaming username not added"}
                        </p>
                      </div>
                      <span style={{
                        color: member.member_role === "captain" ? "#c4b5fd" : "#93c5fd",
                        fontSize: "12px",
                        textTransform: "capitalize"
                      }}>
                        {member.member_role}
                      </span>
                    </div>
                  ))}
                  {(!team.members || team.members.length === 0) && (
                    <p style={styles.muted}>Member details are not available.</p>
                  )}
                </div>
                <p style={styles.muted}>
                  Invite Code: <strong>{team.invite_code}</strong>
                </p>
                <button
                  style={buttonStyle(false)}
                  onClick={() => copyCode(team.invite_code)}
                >
                  <Copy size={15} /> Copy Invite Code
                </button>
              </div>
            ))}

            {teams.length === 0 && (
              <p style={styles.muted}>
                You have not joined any team yet.
              </p>
            )}
          </div>

          <div style={styles.card}>
            <h2><Swords size={22} /> Join a Team</h2>
            <form onSubmit={joinTeam}>
              <input
                style={styles.input}
                value={inviteCode}
                onChange={e => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Enter 18-character invite code"
                maxLength={18}
                required
              />
              <button style={styles.button} type="submit">
                <Users size={16} /> Join Team
              </button>
            </form>
            <p style={styles.muted}>
              You must join that tournament before joining its team.
            </p>
          </div>
        </>
      )}

      {tab === "leaderboard" && (
        <div style={styles.card}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px"
          }}>
            <div>
              <h2><Trophy size={22} /> Global Leaderboard</h2>
              <p style={styles.muted}>
                Verified match results के आधार पर खिलाड़ियों की Ranking
              </p>
            </div>
            <button
              style={buttonStyle(false)}
              onClick={loadDashboard}
              disabled={loading}
            >
              <RefreshCw size={15} /> Refresh Ranking
            </button>
          </div>

          {leaderboard.length > 0 ? (
            <div style={{ marginTop: "16px" }}>
              {leaderboard.map((entry, index) => {
                const isCurrentPlayer =
                  Number(player.id) === Number(entry.player_id);

                return (
                  <div
                    key={entry.player_id}
                    style={{
                      background: isCurrentPlayer ? "#252044" : "#0e1425",
                      border: isCurrentPlayer
                        ? "1px solid #8b5cf6"
                        : "1px solid #303951",
                      borderRadius: "12px",
                      padding: "15px",
                      margin: "12px 0",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "14px"
                    }}
                  >
                    <div style={{
                      minWidth: "42px",
                      height: "42px",
                      borderRadius: "50%",
                      background: index === 0
                        ? "#854d0e"
                        : index === 1
                          ? "#475569"
                          : index === 2
                            ? "#78350f"
                            : "#26334d",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: "bold",
                      fontSize: "17px"
                    }}>
                      {index + 1}
                    </div>

                    <div style={{ flex: 1, minWidth: "150px" }}>
                      <strong style={{ fontSize: "16px" }}>
                        {entry.display_name ||
                          entry.gaming_username ||
                          `Player ${entry.player_id}`}
                      </strong>
                      {isCurrentPlayer && (
                        <span style={{
                          color: "#c4b5fd",
                          fontSize: "12px",
                          marginLeft: "8px"
                        }}>
                          You
                        </span>
                      )}
                      <p style={styles.muted}>
                        {entry.gaming_username || "Gaming name not added"}
                        {entry.game_name ? ` · ${entry.game_name}` : ""}
                      </p>
                    </div>

                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4,minmax(55px,1fr))",
                      gap: "12px",
                      flex: "2",
                      minWidth: "230px",
                      textAlign: "center"
                    }}>
                      <div>
                        <strong style={{ color: "#c4b5fd" }}>
                          {Number(entry.total_points || 0).toLocaleString("en-IN")}
                        </strong>
                        <p style={styles.muted}>Points</p>
                      </div>
                      <div>
                        <strong>
                          {Number(entry.total_kills || 0)}
                        </strong>
                        <p style={styles.muted}>Kills</p>
                      </div>
                      <div>
                        <strong>
                          {Number(entry.matches_played || 0)}
                        </strong>
                        <p style={styles.muted}>Matches</p>
                      </div>
                      <div>
                        <strong style={{ color: "#4ade80" }}>
                          {Number(entry.wins || 0)}
                        </strong>
                        <p style={styles.muted}>Wins</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{
              textAlign: "center",
              padding: "35px 15px",
              background: "#0e1425",
              borderRadius: "12px",
              marginTop: "15px"
            }}>
              <Medal size={42} color="#c4b5fd" />
              <h3>No Rankings Yet</h3>
              <p style={styles.muted}>
                अभी कोई Verified Match Result उपलब्ध नहीं है।
                Match Results verify होने के बाद यहाँ खिलाड़ियों की
                Ranking दिखाई देगी।
              </p>
            </div>
          )}
        </div>
      )}

      {tab === "profile" && (
        <div style={styles.card}>
          <div style={{
            height: "170px",
            borderRadius: "12px",
            background: `linear-gradient(110deg,rgba(15,23,42,.25),rgba(15,23,42,.7)), url("/api/player/media?asset=cover&v=${mediaVersion}") center/cover, linear-gradient(120deg,#312e81,#0f172a,#581c87)`,
            border: "1px solid #38445f",
            position: "relative",
            marginBottom: "58px"
          }}>
            <div style={{
              position: "absolute",
              left: "18px",
              bottom: "-48px",
              width: "104px",
              height: "104px",
              borderRadius: "50%",
              border: "4px solid #151b2e",
              background: "#202a40",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}>
              <img
                src={`/api/player/media?asset=avatar&v=${mediaVersion}`}
                alt="Profile"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          </div>
          <h2>Edit Profile</h2>
          <p style={styles.muted}>अपनी Profile Picture और Cover Background लगाएँ। JPG, PNG, WEBP या GIF — अधिकतम 5 MB।</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", margin: "12px 0 20px" }}>
            <label style={{ ...styles.button, cursor: "pointer" }}>
              <Camera size={16} /> {mediaLoading === "avatar" ? "Uploading..." : "Change Profile Picture"}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={Boolean(mediaLoading)} onChange={e => { uploadProfileImage(e.target.files?.[0], "avatar"); e.target.value = ""; }} style={{ display: "none" }} />
            </label>
            <label style={{ ...styles.button, background: "#334155", cursor: "pointer" }}>
              <ImagePlus size={16} /> {mediaLoading === "cover" ? "Uploading..." : "Change Cover Image"}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={Boolean(mediaLoading)} onChange={e => { uploadProfileImage(e.target.files?.[0], "cover"); e.target.value = ""; }} style={{ display: "none" }} />
            </label>
          </div>
          <form onSubmit={saveProfile}>
            <label style={styles.muted}>Full Name</label>
            <input
              style={styles.input}
              value={profileForm.displayName}
              onChange={e => setProfileForm({ ...profileForm, displayName: e.target.value })}
              maxLength={100}
              required
            />
            <label style={styles.muted}>Gaming Username</label>
            <input
              style={styles.input}
              value={profileForm.gamingUsername}
              onChange={e => setProfileForm({ ...profileForm, gamingUsername: e.target.value })}
              maxLength={50}
            />
            <label style={styles.muted}>Favourite Game</label>
            <input
              style={styles.input}
              value={profileForm.gameName}
              onChange={e => setProfileForm({ ...profileForm, gameName: e.target.value })}
              maxLength={80}
            />
            <label style={styles.muted}>Mobile Number</label>
            <input
              style={styles.input}
              type="tel"
              value={profileForm.mobileNumber}
              onChange={e => setProfileForm({ ...profileForm, mobileNumber: e.target.value })}
              maxLength={20}
            />
            <label style={styles.muted}>Bio</label>
            <textarea
              style={{ ...styles.input, minHeight: "90px", resize: "vertical" }}
              value={profileForm.bio}
              onChange={e => setProfileForm({ ...profileForm, bio: e.target.value })}
              maxLength={300}
            />
            <p><strong>Email:</strong> {player.email}</p>
            <p style={styles.muted}>Email cannot be changed from this form.</p>
            <button style={styles.button} type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>
      )}

      <p style={{
        ...styles.muted,
        textAlign: "center",
        margin: "25px 0"
      }}>
        AI Creation Universe · Nexus Esports Player Area
      </p>
    </section>
  );
}
