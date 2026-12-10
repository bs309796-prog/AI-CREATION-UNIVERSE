import React from "react";
import { createRoot } from "react-dom/client";
import { Gamepad2, ShieldCheck, UserCircle } from "lucide-react";
import AdminDashboard from "./AdminDashboard";
import PlayerAuth from "./PlayerAuth";
import "./style.css";
import "./nexus.css";

function NexusApp() {
  const [page, setPage] = React.useState("home");
  if (page === "player") return <PlayerAuth onBack={() => setPage("home")} />;
  if (page === "admin") return <AdminDashboard onBack={() => setPage("home")} />;

  return (
    <main className="nexus-shell">
      <header className="nexus-header">
        <div className="nexus-brand"><Gamepad2 size={24} /> <span>NEXUS ESPORTS</span></div>
        <span className="nexus-subtitle">Tournament Arena</span>
      </header>
      <section className="nexus-welcome">
        <p className="nexus-eyebrow">COMPETE • CONNECT • CONQUER</p>
        <h1>Welcome to Nexus Esports</h1>
        <p>Join tournaments, build your team, track matches and climb the leaderboard.</p>
        <div className="nexus-actions">
          <button onClick={() => setPage("player")}><UserCircle size={18} /> Player Account</button>
          <button className="secondary" onClick={() => setPage("admin")}><ShieldCheck size={18} /> Admin Dashboard</button>
        </div>
      </section>
      <footer className="nexus-footer">Nexus Esports Tournament Platform</footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<React.StrictMode><NexusApp /></React.StrictMode>);
