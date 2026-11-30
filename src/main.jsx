
import React from "react";
import { createRoot } from "react-dom/client";
import {
  Sparkles,
  Globe,
  Gamepad2,
  Smartphone,
  FolderOpen,
  LayoutDashboard,
  Settings,
  ArrowRight,
  Crown,
  WandSparkles,
  ShieldCheck,
  UserCircle,
  Search,
  Bell,
  Plus,
  ChevronDown,
  FileText,
  Store,
  BarChart3,
  CircleHelp,
  Wallet
} from "lucide-react";

import WebsiteStudio from "./WebsiteStudio";
import DashboardHome from "./DashboardHome";
import AdminDashboard from "./AdminDashboard";
import PlayerAuth from "./PlayerAuth";
import "./style.css";

function App() {
  const [active, setActive] = React.useState("Dashboard");
  const [prompt, setPrompt] = React.useState("");

  const menu = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Website Studio", icon: Globe },
    { name: "Game Studio", icon: Gamepad2 },
    { name: "App Studio", icon: Smartphone },
    { name: "My Projects", icon: FolderOpen },
    { name: "AI Assistant", icon: Sparkles },
    { name: "Templates", icon: FileText },
    { name: "Marketplace", icon: Store },
    { name: "Analytics", icon: BarChart3 },
    { name: "Earnings", icon: Wallet },
    { name: "Player Account", icon: UserCircle },
    { name: "Admin Dashboard", icon: ShieldCheck },
    { name: "Help & Support", icon: CircleHelp },
    { name: "Settings", icon: Settings }
  ];

  const studios = [
    {
      name: "AI Website Builder",
      description: "Create professional websites without coding.",
      icon: Globe,
      color: "blue",
      action: "Website Studio"
    },
    {
      name: "AI Game Builder",
      description: "Explore the Game Studio workspace. Advanced game tools are in development.",
      icon: Gamepad2,
      color: "purple",
      status: "In development",
      action: "Game Studio"
    },
    {
      name: "AI App Builder",
      description: "Explore the App Studio workspace. App-building tools are in development.",
      icon: Smartphone,
      color: "green",
      status: "In development",
      action: "App Studio"
    }
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Sparkles /></div>
          <div>
            <h2>AI CREATION</h2>
            <span>UNIVERSE</span>
          </div>
        </div>

        <div className="menu-label">WORKSPACE</div>

        <nav>
          {menu.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                className={active === item.name ? "nav-item active" : "nav-item"}
                onClick={() => setActive(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <Crown size={22} />
            <h3>Unlock your creativity</h3>
            <p>Explore advanced creation tools.</p>
            <button onClick={() => setActive("Settings")}>
              Explore Plans <ArrowRight size={15}/>
            </button>
          </div>

          <div className="user-profile">
            <div className="avatar">AU</div>
            <div>
              <strong>Creator</strong>
              <span>Free Workspace</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar acu-topbar">
          <div className="mobile-brand"><Sparkles size={22}/> AI CREATION UNIVERSE</div>
          <div className="acu-top-search"><Search size={19}/><input aria-label="Search workspace" placeholder="Search anything... (Ctrl + K)" /></div>
          <div className="acu-top-actions">
            <button className="acu-create-btn" onClick={() => setActive("Website Studio")}><Plus size={17}/> Create New</button>
            <button className="acu-notify" aria-label="Notifications"><Bell size={19}/><i/></button>
            <button className="acu-account" onClick={() => setActive("Player Account")}><span className="acu-avatar">AU</span><span><strong>Creator</strong><small>Free Workspace</small></span><ChevronDown size={15}/></button>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Workspace navigation">
          {menu.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={"mobile-" + item.name}
                className={active === item.name ? "mobile-nav-item active" : "mobile-nav-item"}
                onClick={() => setActive(item.name)}
                aria-current={active === item.name ? "page" : undefined}
              >
                <Icon size={17} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="content">

          {active === "Website Studio" ? (
            <WebsiteStudio onBack={() => setActive("Dashboard")} />
          ) : active === "Admin Dashboard" ? (
            <AdminDashboard onBack={() => setActive("Dashboard")} />
          ) : active === "Player Account" ? (
            <PlayerAuth onBack={() => setActive("Dashboard")} />
          ) : active === "Dashboard" ? (
            <DashboardHome onNavigate={setActive} prompt={prompt} setPrompt={setPrompt} />
          ) : (
            <section className="workspace-page">
              <span className="eyebrow">
                <Sparkles size={14}/> AI CREATION UNIVERSE
              </span>

              <h1>{active}</h1>

              <p className="workspace-description">
                Welcome to your {active}. Your creative workspace is ready.
              </p>

              <div className="workspace-placeholder">
                {active === "Game Studio" ? <Gamepad2 size={55}/> :
                 active === "App Studio" ? <Smartphone size={55}/> :
                 active === "AI Assistant" ? <WandSparkles size={55}/> :
                 active === "My Projects" ? <FolderOpen size={55}/> :
                 <Settings size={55}/>}

                <h2>
                  {active === "AI Assistant"
                    ? "Your AI creative assistant"
                    : "Your workspace"}
                </h2>

                <p>
                  Advanced tools and project features will be connected in upcoming development steps.
                </p>

                <button onClick={() => setActive("Dashboard")}>
                  Back to Overview <ArrowRight size={16}/>
                </button>
              </div>
            </section>
          )}

          <footer>
            © 2026 AI Creation Universe. Create Anything. Build Everything.
          </footer>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
