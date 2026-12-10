import React from "react";
import { createRoot } from "react-dom/client";
import {
  Gamepad2, Trophy, Users, CalendarClock, ShieldCheck, UserCircle,
  ArrowRight, RefreshCw, Flame, Target, Swords, CheckCircle2
} from "lucide-react";
import AdminDashboard from "./AdminDashboard";
import PlayerAuth from "./PlayerAuth";
import "./style.css";
import "./nexus.css";

const money = value => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0
}).format(Math.max(0, Number(value || 0)) / 100);

function TournamentCard({ tournament, onJoin }) {
  const status = String(tournament.tournament_status || "upcoming").toLowerCase();
  const starts = tournament.starts_at
    ? new Date(tournament.starts_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Schedule to be announced";
  return (
    <article className="nx-tournament-card">
      <div className="nx-card-top">
        <span className={`nx-status nx-status-${status}`}>{status}</span>
        <span className="nx-game-mode">{String(tournament.game_mode || "solo").toUpperCase()}</span>
      </div>
      <p className="nx-game-name">{tournament.game_name || "Esports"}</p>
      <h3>{tournament.title}</h3>
      <p className="nx-tournament-description">{tournament.description || "Get ready to compete. Join the tournament and prove your skills."}</p>
      <div className="nx-tournament-stats">
        <div><span>Prize pool</span><strong>{money(tournament.prize_pool_paise)}</strong></div>
        <div><span>Entry fee</span><strong>{money(tournament.entry_fee_paise)}</strong></div>
        <div><span>Players</span><strong>{Number(tournament.registered_players || 0)} / {Number(tournament.max_participants || 0)}</strong></div>
      </div>
      <div className="nx-card-bottom">
        <span><CalendarClock size={15}/>{starts}</span>
        <button onClick={onJoin} disabled={tournament.registration_status !== "open" || status !== "upcoming"}>
          {tournament.registration_status === "open" && status === "upcoming" ? "Join now" : "Not open"}
          <ArrowRight size={16}/>
        </button>
      </div>
    </article>
  );
}

function HomePage({ onPlayer, onAdmin }) {
  const [tournaments, setTournaments] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [form, setForm] = React.useState({
    playerName: "", email: "", gamingUsername: "", gameName: "Free Fire", mobileNumber: ""
  });
  const [submitting, setSubmitting] = React.useState(false);
  const [notice, setNotice] = React.useState("");

  const loadTournaments = React.useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/tournaments", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not load tournaments.");
      setTournaments(data.tournaments || []);
    } catch (error) {
      setLoadError(error.message || "Tournament list is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { loadTournaments(); }, [loadTournaments]);

  async function register(e) {
    e.preventDefault();
    setSubmitting(true);
    setNotice("");
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Registration failed.");
      setNotice(`Registration submitted successfully. Reference #${data.registrationId}.`);
      setForm({ playerName: "", email: "", gamingUsername: "", gameName: "Free Fire", mobileNumber: "" });
    } catch (error) {
      setNotice(error.message || "Registration could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  const upcoming = tournaments.filter(t => ["upcoming", "live"].includes(String(t.tournament_status || "").toLowerCase()));

  return (
    <main className="nx-site">
      <header className="nx-nav">
        <a className="nx-brand" href="#home" aria-label="Nexus Esports home">
          <span className="nx-brand-mark"><Gamepad2 size={23}/></span>
          <span>NEXUS<span className="nx-brand-accent">ESPORTS</span></span>
        </a>
        <nav className="nx-nav-links">
          <a href="#tournaments">Tournaments</a>
          <a href="#how-it-works">How it works</a>
          <a href="#register">Register</a>
        </nav>
        <button className="nx-nav-cta" onClick={onPlayer}><UserCircle size={17}/> Player Login</button>
      </header>

      <section className="nx-hero" id="home">
        <div className="nx-hero-grid"></div>
        <div className="nx-hero-content">
          <div className="nx-kicker"><span></span> THE NEXT BATTLE STARTS HERE</div>
          <h1>PLAY BOLD.<br/><em>WIN BIG.</em></h1>
          <p>Enter the arena, build your squad and compete in Free Fire and BGMI tournaments. Your next victory begins at Nexus.</p>
          <div className="nx-hero-actions">
            <a className="nx-primary-button" href="#tournaments">Explore tournaments <ArrowRight size={18}/></a>
            <button className="nx-outline-button" onClick={onPlayer}>Player account</button>
          </div>
          <div className="nx-hero-points">
            <span><Trophy size={16}/> Competitive tournaments</span>
            <span><Users size={16}/> Solo, Duo & Squad</span>
            <span><Target size={16}/> Track your performance</span>
          </div>
        </div>
        <div className="nx-hero-emblem" aria-hidden="true">
          <div className="nx-emblem-ring"><Swords size={78}/></div>
          <span>ENTER THE ARENA</span>
        </div>
        <div className="nx-hero-bottom">NEXUS ARENA <span>•</span> COMPETE WITH HONOUR <span>•</span> RISE TO THE TOP</div>
      </section>

      <section className="nx-section nx-tournaments" id="tournaments">
        <div className="nx-section-heading">
          <div><p className="nx-section-kicker">FIND YOUR NEXT MATCH</p><h2>Featured <em>Tournaments</em></h2><p className="nx-section-subtitle">Choose your game, assemble your team and claim your place on the leaderboard.</p></div>
          <button className="nx-refresh" onClick={loadTournaments} disabled={loading}><RefreshCw size={16}/> Refresh</button>
        </div>
        {loading ? <div className="nx-empty"><span className="nx-loader"></span><p>Loading tournaments...</p></div> :
          loadError ? <div className="nx-empty"><p>{loadError}</p><button className="nx-refresh" onClick={loadTournaments}>Try again</button></div> :
          upcoming.length ? <div className="nx-tournament-grid">{upcoming.map(t => <TournamentCard key={t.id} tournament={t} onJoin={onPlayer}/>)}</div> :
          <div className="nx-empty"><Trophy size={34}/><h3>No active tournaments yet</h3><p>New battles will appear here. Check back soon.</p></div>}
      </section>

      <section className="nx-how" id="how-it-works">
        <div className="nx-section nx-how-inner">
          <div><p className="nx-section-kicker">YOUR JOURNEY TO THE TOP</p><h2>How to <em>compete</em></h2><p className="nx-section-subtitle">Get started in a few simple steps.</p></div>
          <div className="nx-steps">
            <div><b>01</b><UserCircle/><h3>Create your player account</h3><p>Sign up and complete your gaming profile.</p></div>
            <div><b>02</b><Flame/><h3>Choose a tournament</h3><p>Pick Free Fire or BGMI and select your mode.</p></div>
            <div><b>03</b><Trophy/><h3>Play and climb</h3><p>Compete, earn verified points and rise up the leaderboard.</p></div>
          </div>
        </div>
      </section>

      <section className="nx-section nx-register" id="register">
        <div className="nx-register-copy"><p className="nx-section-kicker">READY TO ENTER?</p><h2>Your next win<br/><em>starts here.</em></h2><p>Create your player account for full tournament access, or submit the quick registration form.</p><button className="nx-primary-button" onClick={onPlayer}>Open player account <ArrowRight size={18}/></button></div>
        <form className="nx-register-form" onSubmit={register}>
          <h3>Quick Tournament Registration</h3>
          <p>Submit your player details to the Nexus team.</p>
          {notice && <div className="nx-notice" role="status">{notice}</div>}
          <label>Player name<input value={form.playerName} onChange={e=>setForm({...form,playerName:e.target.value})} maxLength={100} required placeholder="Your full name"/></label>
          <label>Email address<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} maxLength={254} required placeholder="you@example.com"/></label>
          <label>Gaming username<input value={form.gamingUsername} onChange={e=>setForm({...form,gamingUsername:e.target.value})} maxLength={50} required placeholder="In-game name"/></label>
          <div className="nx-form-row">
            <label>Game<select value={form.gameName} onChange={e=>setForm({...form,gameName:e.target.value})}><option>Free Fire</option><option>BGMI</option></select></label>
            <label>Mobile number<input type="tel" value={form.mobileNumber} onChange={e=>setForm({...form,mobileNumber:e.target.value})} maxLength={20} required placeholder="Mobile number"/></label>
          </div>
          <button className="nx-primary-button nx-submit" disabled={submitting}>{submitting ? "Submitting..." : "Submit registration"} <ArrowRight size={18}/></button>
          <small><CheckCircle2 size={13}/> Your details are submitted securely to Nexus Esports.</small>
        </form>
      </section>

      <footer className="nx-footer">
        <a className="nx-brand" href="#home"><span className="nx-brand-mark"><Gamepad2 size={20}/></span><span>NEXUS<span className="nx-brand-accent">ESPORTS</span></span></a>
        <p>Play fair. Compete hard. Respect every player.</p>
        <div><button onClick={onPlayer}>Player Area</button><button onClick={onAdmin}><ShieldCheck size={15}/> Admin</button></div>
        <small>© {new Date().getFullYear()} Nexus Esports Tournament Platform.</small>
      </footer>
    </main>
  );
}

function NexusApp() {
  const [page, setPage] = React.useState("home");
  if (page === "player") return <PlayerAuth onBack={() => setPage("home")} />;
  if (page === "admin") return <AdminDashboard onBack={() => setPage("home")} />;
  return <HomePage onPlayer={() => setPage("player")} onAdmin={() => setPage("admin")} />;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><NexusApp /></React.StrictMode>);
