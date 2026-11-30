import React from "react";
import { createRoot } from "react-dom/client";
import {
  Sparkles, Globe, Gamepad2, Smartphone, FolderOpen, LayoutDashboard,
  Settings, ArrowRight, Crown, WandSparkles, ShieldCheck, UserCircle,
  CircleDollarSign, LifeBuoy, Bot, Code2, Layers3, Search, Bell,
  Plus, Rocket, Monitor, Palette, MessageSquare, Download, Clock3,
  CheckCircle2, CircleHelp, Send, ChevronRight, Zap, Cpu, Database,
  LockKeyhole, SlidersHorizontal, ExternalLink, RefreshCw, Menu, X
} from "lucide-react";
import WebsiteStudio from "./WebsiteStudio";
import AdminDashboard from "./AdminDashboard";
import PlayerAuth from "./PlayerAuth";
import "./style.css";

const menu = [
  { name: "Overview", icon: LayoutDashboard, group: "WORKSPACE" },
  { name: "Website Studio", icon: Globe, group: "CREATE" },
  { name: "Game Studio", icon: Gamepad2, group: "CREATE" },
  { name: "App Studio", icon: Smartphone, group: "CREATE" },
  { name: "AI Studio", icon: Cpu, group: "CREATE" },
  { name: "My Projects", icon: FolderOpen, group: "MANAGE" },
  { name: "Earnings Dashboard", icon: CircleDollarSign, group: "MANAGE" },
  { name: "AI Assistant", icon: Bot, group: "MANAGE" },
  { name: "Player Account", icon: UserCircle, group: "ACCOUNT" },
  { name: "Admin Dashboard", icon: ShieldCheck, group: "ACCOUNT" },
  { name: "Settings", icon: Settings, group: "ACCOUNT" },
  { name: "Help & Support", icon: LifeBuoy, group: "ACCOUNT" }
];

function RobotGlobe() {
  return <svg className="robot-globe" viewBox="0 0 440 390" role="img" aria-label="AI robot holding a glowing globe">
    <defs>
      <linearGradient id="botMetal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e9f7ff"/><stop offset=".38" stopColor="#829db9"/><stop offset=".72" stopColor="#344e6b"/><stop offset="1" stopColor="#d6e9f8"/></linearGradient>
      <linearGradient id="botDark" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#263c56"/><stop offset="1" stopColor="#091827"/></linearGradient>
      <linearGradient id="globe" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#76f5ff"/><stop offset=".45" stopColor="#258ce8"/><stop offset="1" stopColor="#263bba"/></linearGradient>
      <radialGradient id="glow"><stop stopColor="#63eaff" stopOpacity=".45"/><stop offset="1" stopColor="#2b8cff" stopOpacity="0"/></radialGradient>
      <filter id="softGlow"><feGaussianBlur stdDeviation="8"/></filter>
    </defs>
    <ellipse cx="270" cy="190" rx="165" ry="160" fill="url(#glow)"/>
    <circle cx="295" cy="112" r="76" fill="#3bdcff" opacity=".16" filter="url(#softGlow)"/>
    <path d="M174 310c-3-38 9-74 37-94l28-17 91 8 36 37 17 66z" fill="url(#botDark)" stroke="#6485a6" strokeWidth="3"/>
    <path d="M208 226l-28 35 8 60h44l12-70z" fill="url(#botMetal)" stroke="#8db8d5" strokeWidth="3"/>
    <path d="M329 221l40 17 23 54-31 17-39-48z" fill="url(#botMetal)" stroke="#8db8d5" strokeWidth="3"/>
    <path d="M218 120c0-46 30-77 76-77s75 31 75 77v53c0 43-30 72-75 72s-76-29-76-72z" fill="url(#botMetal)" stroke="#b6d8ed" strokeWidth="4"/>
    <path d="M230 132c0-29 22-50 64-50s64 21 64 50v26c0 31-22 48-64 48s-64-17-64-48z" fill="url(#botDark)" stroke="#5c86a8" strokeWidth="2"/>
    <path d="M251 142h23m29 0h23" stroke="#72efff" strokeWidth="8" strokeLinecap="round"/>
    <path d="M286 174h19" stroke="#8ca9c4" strokeWidth="4" strokeLinecap="round"/>
    <path d="M293 42V23m-12 0h24" stroke="#8bdfff" strokeWidth="5" strokeLinecap="round"/>
    <circle cx="294" cy="19" r="7" fill="#73edff"/>
    <path d="M215 140l-21 8v32l23 6m154-46 22 8v32l-23 6" fill="url(#botMetal)" stroke="#8db8d5" strokeWidth="3"/>
    <path d="M212 236l-41 26-12 45 28 10 28-41m151-35 34 23 16 39-27 12-31-34" fill="none" stroke="url(#botMetal)" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M179 300c-5 13 3 25 18 27l20 1 11-14-14-18z" fill="url(#botMetal)" stroke="#9cc7df" strokeWidth="3"/>
    <path d="M367 298c-1 13-12 21-27 18l-18-5-6-17 19-13z" fill="url(#botMetal)" stroke="#9cc7df" strokeWidth="3"/>
    <path d="M230 288c22-17 45-23 68-18 18 4 29 16 36 32l-14 24H245z" fill="url(#botDark)" stroke="#6485a6" strokeWidth="3"/>
    <path d="M245 308c17-10 42-12 63-4" stroke="#70eaff" strokeWidth="3" opacity=".8" fill="none"/>
    <circle cx="302" cy="286" r="61" fill="#42cfff" opacity=".22" filter="url(#softGlow)"/>
    <circle cx="302" cy="286" r="43" fill="url(#globe)" stroke="#8af3ff" strokeWidth="3"/>
    <path d="M278 254l10 7 4 14-9 8-2 15 12 14 8-5 4-15 14-9 9-18-14-10-15 4-9-9z" fill="#8dffdf" opacity=".95"/>
    <path d="M267 282c19 10 48 12 70 3M278 247c-11 20-12 51 1 77m43-75c13 23 13 48 0 71" fill="none" stroke="#c5fbff" strokeWidth="1.6" opacity=".6"/>
    <path d="M265 236c18-8 48-11 70-1" fill="none" stroke="#8cf2ff" strokeWidth="2" opacity=".6"/>
    <path d="M110 345h250" stroke="#48dfff" strokeWidth="2" opacity=".25"/>
    <circle cx="132" cy="95" r="4" fill="#66eaff"/><circle cx="390" cy="115" r="3" fill="#66eaff"/><circle cx="382" cy="205" r="5" fill="#66eaff"/>
    <path d="M96 165l14-14m-14 0 14 14M384 54l11-11m-11 0 11 11" stroke="#6cecff" strokeWidth="2" opacity=".55"/>
  </svg>;
}

function HeroDashboard({ setActive }) {
  return <>
    <section className="acu-hero">
      <div className="hero-copy">
        <div className="acu-kicker"><span className="kicker-dot"/> THE NEXT ERA OF DIGITAL CREATION</div>
        <h1>Imagine it.<br/><em>Create it.</em><br/>Launch it globally.</h1>
        <p>One intelligent universe to build websites, apps and games — powered by AI, shaped by your imagination.</p>
        <div className="hero-actions">
          <button className="primary-action" onClick={() => setActive("AI Studio")}>Start Creating <ArrowRight size={17}/></button>
          <button className="ghost-action" onClick={() => setActive("My Projects")}>Explore Workspace</button>
        </div>
        <div className="hero-proof"><span><CheckCircle2 size={14}/> One unified workspace</span><span><Globe size={14}/> Built for the world</span></div>
      </div>
      <div className="hero-visual"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><RobotGlobe/><div className="hero-float-tag"><span className="live-dot"/> AI CORE <b>ONLINE</b></div><div className="hero-globe-tag"><Globe size={14}/> GLOBAL REACH</div></div>
      <div className="hero-grid-glow"/>
    </section>
    <section className="dashboard-stats">
      <div className="stat-tile"><span className="stat-icon"><Layers3/></span><div><strong>3</strong><small>Creation Studios</small></div><span className="stat-foot">Build anything</span></div>
      <div className="stat-tile"><span className="stat-icon violet"><FolderOpen/></span><div><strong>My Workspace</strong><small>Projects in one place</small></div><span className="stat-foot">Organized</span></div>
      <div className="stat-tile"><span className="stat-icon green"><ShieldCheck/></span><div><strong>Secure</strong><small>Account & project space</small></div><span className="stat-foot">Protected</span></div>
      <div className="stat-tile"><span className="stat-icon amber"><Zap/></span><div><strong>AI Powered</strong><small>Multi-model direction</small></div><span className="stat-foot">Intelligent tools</span></div>
    </section>
    <div className="section-title-row"><div><span className="acu-kicker">YOUR WORKBENCH</span><h2>Choose your creation studio</h2><p>Every studio has its own focused workspace.</p></div><span className="section-count">01 — 03</span></div>
    <div className="studio-showcase">
      <button className="showcase-card website-card" onClick={() => setActive("Website Studio")}><span className="showcase-icon"><Globe/></span><span className="showcase-number">01 / WEB</span><h3>Website Studio</h3><p>Design, edit and export responsive websites with a visual builder.</p><span className="card-link">Open Website Studio <ArrowRight size={16}/></span><div className="showcase-art web-art"><Monitor/><span/><span/><span/></div></button>
      <button className="showcase-card game-card" onClick={() => setActive("Game Studio")}><span className="showcase-icon"><Gamepad2/></span><span className="showcase-number">02 / GAME</span><h3>Game Studio</h3><p>Shape game concepts, worlds, mechanics and playable prototypes.</p><span className="card-link">Open Game Studio <ArrowRight size={16}/></span><div className="showcase-art game-art"><Gamepad2/></div></button>
      <button className="showcase-card app-card" onClick={() => setActive("App Studio")}><span className="showcase-icon"><Smartphone/></span><span className="showcase-number">03 / APP</span><h3>App Studio</h3><p>Plan mobile experiences, screens, features and app structure.</p><span className="card-link">Open App Studio <ArrowRight size={16}/></span><div className="showcase-art app-art"><Smartphone/></div></button>
    </div>
    <section className="dashboard-lower">
      <div className="lower-panel recent-panel"><div className="panel-top"><div><span className="acu-kicker">YOUR ACTIVITY</span><h3>Recent projects</h3></div><button onClick={() => setActive("My Projects")}>View projects <ArrowRight size={15}/></button></div><div className="dashboard-empty"><FolderOpen size={26}/><strong>Your project space is ready</strong><p>Projects you save in the studios will be organized here.</p><button onClick={() => setActive("Website Studio")}>Create your first project <Plus size={15}/></button></div></div>
      <div className="lower-panel quick-panel-new"><span className="acu-kicker">QUICK ACCESS</span><h3>Go straight to work</h3><button onClick={() => setActive("AI Studio")}><Cpu/> AI Studio <ChevronRight/></button><button onClick={() => setActive("Earnings Dashboard")}><CircleDollarSign/> Earnings <ChevronRight/></button><button onClick={() => setActive("Help & Support")}><LifeBuoy/> Help & Support <ChevronRight/></button></div>
    </section>
  </>;
}

function StudioShell({kind, icon:Icon, subtitle, accent, children}) {
  return <section className={"module-page "+accent}><div className="module-heading"><div className="module-icon"><Icon size={25}/></div><div><span className="acu-kicker">AI CREATION UNIVERSE / WORKSPACE</span><h1>{kind}</h1><p>{subtitle}</p></div></div>{children}</section>;
}

function AppStudio() {
  const [idea,setIdea]=React.useState("");
  const [platform,setPlatform]=React.useState("Android + iOS");
  const [category,setCategory]=React.useState("Business");
  const [features,setFeatures]=React.useState(["User accounts","Dashboard","Notifications"]);
  const options=["User accounts","Dashboard","Notifications","Payments","Chat","Admin panel","Analytics","Dark mode"];
  return <StudioShell kind="App Studio" icon={Smartphone} subtitle="Plan the structure and experience of your next mobile application." accent="app-module">
    <div className="app-workbench"><div className="app-config"><div className="module-card"><div className="card-eyebrow">01 / PROJECT BRIEF</div><h2>What app are you imagining?</h2><p>Describe the problem your app solves and who will use it.</p><textarea value={idea} onChange={e=>setIdea(e.target.value)} placeholder="Example: A local services app where customers can find professionals, book appointments and pay online..."/></div><div className="module-card"><div className="card-eyebrow">02 / APP FOUNDATION</div><label>Target platform</label><select value={platform} onChange={e=>setPlatform(e.target.value)}><option>Android + iOS</option><option>Android</option><option>iOS</option><option>Progressive Web App</option></select><label>App category</label><select value={category} onChange={e=>setCategory(e.target.value)}>{["Business","Social","Education","Shopping","Finance","Entertainment","Productivity","Other"].map(x=><option key={x}>{x}</option>)}</select></div><div className="module-card"><div className="card-eyebrow">03 / CORE FEATURES</div><div className="feature-check-grid">{options.map(x=><label key={x}><input type="checkbox" checked={features.includes(x)} onChange={e=>setFeatures(old=>e.target.checked?[...old,x]:old.filter(v=>v!==x))}/>{x}</label>)}</div></div><button className="primary-action" onClick={()=>window.alert("Your app brief is prepared in this workspace. AI generation will be connected in the app-generation workflow.")} disabled={!idea.trim()}>Prepare App Blueprint <ArrowRight size={16}/></button></div><div className="app-preview-column"><div className="preview-head"><span>LIVE STRUCTURE PREVIEW</span><span className="preview-status">BLUEPRINT</span></div><div className="phone-frame"><div className="phone-notch"/><div className="phone-screen"><div className="phone-top"><span>9:41</span><span>●●●</span></div><div className="phone-brand"><Sparkles/> YOUR APP</div><div className="phone-welcome">Welcome back<span>Your app starts here.</span></div><div className="phone-widget"><span>OVERVIEW</span><strong>{category}</strong><small>App category</small></div><div className="phone-skeleton"><i/><i/><i/></div><div className="phone-nav"><span>⌂</span><span>▦</span><span>◉</span><span>☻</span></div></div></div><div className="preview-meta"><span><Monitor size={14}/>{platform}</span><span><Layers3 size={14}/>{features.length} selected features</span></div></div></div>
  </StudioShell>;
}

function GameStudio() {
  const [genre,setGenre]=React.useState("Adventure");
  const [mode,setMode]=React.useState("Single Player");
  const [idea,setIdea]=React.useState("");
  const [world,setWorld]=React.useState("Fantasy");
  return <StudioShell kind="Game Studio" icon={Gamepad2} subtitle="Build the concept, gameplay loop and world for your next game." accent="game-module">
    <div className="game-banner"><div><span className="acu-kicker">GAME DESIGN WORKSPACE</span><h2>Every great game begins with a world.</h2><p>Define your vision first. Shape the experience step by step.</p></div><div className="game-banner-art"><Gamepad2 size={90}/><span/></div></div>
    <div className="game-layout"><div className="game-setup"><div className="module-card"><div className="card-eyebrow">01 / GAME CONCEPT</div><h3>Describe your game</h3><textarea value={idea} onChange={e=>setIdea(e.target.value)} placeholder="A mysterious open-world adventure where players explore ancient floating islands..."/></div><div className="module-card"><div className="card-eyebrow">02 / GAME STYLE</div><label>Genre</label><div className="choice-chips">{["Adventure","Action","Racing","Puzzle","Strategy","Simulation","Horror","RPG"].map(x=><button className={genre===x?"selected":""} onClick={()=>setGenre(x)} key={x}>{x}</button>)}</div><label>World setting</label><select value={world} onChange={e=>setWorld(e.target.value)}>{["Fantasy","Sci-fi","Modern City","Historical","Post-apocalyptic","Cartoon World"].map(x=><option key={x}>{x}</option>)}</select><label>Game mode</label><div className="choice-chips"><button className={mode==="Single Player"?"selected":""} onClick={()=>setMode("Single Player")}>Single Player</button><button className={mode==="Multiplayer"?"selected":""} onClick={()=>setMode("Multiplayer")}>Multiplayer</button><button className={mode==="Co-op"?"selected":""} onClick={()=>setMode("Co-op")}>Co-op</button></div></div><button className="primary-action" disabled={!idea.trim()} onClick={()=>window.alert("Your game concept is ready in this design workspace. Game generation and playable export are separate implementation steps.")}>Create Game Design Brief <ArrowRight size={16}/></button></div><div className="game-preview"><div className="preview-head"><span>WORLD PREVIEW</span><span className="preview-status">CONCEPT</span></div><div className="world-scene"><div className="world-sun"/><div className="world-mountain mountain-a"/><div className="world-mountain mountain-b"/><div className="world-platform"/><div className="world-player">✦</div><div className="world-label"><span>{world.toUpperCase()} WORLD</span><b>{genre.toUpperCase()}</b></div></div><div className="game-preview-stats"><span><small>GENRE</small><b>{genre}</b></span><span><small>MODE</small><b>{mode}</b></span><span><small>WORLD</small><b>{world}</b></span></div></div></div>
  </StudioShell>;
}

function AIStudio() {
 const [prompt,setPrompt]=React.useState("");
 const [provider,setProvider]=React.useState("Auto select");
 return <StudioShell kind="AI Studio" icon={Cpu} subtitle="A dedicated control room for choosing AI capabilities and preparing creation tasks." accent="ai-module">
  <div className="ai-control-banner"><div><span className="acu-kicker">INTELLIGENCE CONTROL CENTER</span><h2>One workspace. Multiple AI engines.</h2><p>Provider availability depends on server configuration and API credentials.</p></div><div className="ai-core-orb"><Cpu size={45}/><span/></div></div>
  <div className="provider-grid">{[{n:"Google Gemini",d:"Multimodal reasoning and generation",c:"gemini"},{n:"OpenAI",d:"Language, reasoning and creative workflows",c:"openai"},{n:"Anthropic Claude",d:"Long-form analysis and writing",c:"claude"},{n:"DeepSeek",d:"Reasoning and coding workflows",c:"deepseek"}].map((p,i)=><div className="provider-card" key={p.n}><div className={"provider-mark "+p.c}>{["G","◎","✳","D"][i]}</div><div><strong>{p.n}</strong><small>{p.d}</small></div><span className="provider-state">CONFIG-DEPENDENT</span></div>)}</div>
  <div className="module-card ai-task-card"><div className="card-eyebrow">NEW AI TASK</div><h3>What should the AI help you create?</h3><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Describe a task, idea or problem..."/><div className="ai-task-bottom"><select value={provider} onChange={e=>setProvider(e.target.value)}><option>Auto select</option><option>Google Gemini</option><option>OpenAI</option><option>Anthropic Claude</option><option>DeepSeek</option></select><button className="primary-action" disabled={!prompt.trim()} onClick={()=>window.alert("Task brief saved in this workspace. Provider execution depends on configured API connections.")}>Prepare AI Task <ArrowRight size={16}/></button></div></div>
 </StudioShell>;
}

function ProjectsPage() {
 const [projects,setProjects]=React.useState([]);
 const [filter,setFilter]=React.useState("All");
 const [notice,setNotice]=React.useState("");
 const load=()=>{try{const saved=JSON.parse(localStorage.getItem("acu-website-projects")||"{}");setProjects(Object.entries(saved).map(([name,data])=>({name,type:"Website",updated:"Saved on this device",data})));setNotice("");}catch{setNotice("Could not read locally saved projects.");}};
 React.useEffect(()=>{load();},[]);
 const shown=filter==="All"?projects:projects.filter(p=>p.type===filter);
 return <StudioShell kind="My Projects" icon={FolderOpen} subtitle="Your saved creative work, organized in one project library." accent="projects-module">
  <div className="project-toolbar"><div className="project-search"><Search size={17}/><span>Search your saved projects</span></div><button className="secondary-action" onClick={load}><RefreshCw size={15}/> Refresh library</button></div>
  <div className="project-filters">{["All","Website","App","Game"].map(x=><button key={x} className={filter===x?"selected":""} onClick={()=>setFilter(x)}>{x}</button>)}</div>
  {notice&&<p className="module-notice">{notice}</p>}
  {shown.length?<div className="project-grid">{shown.map(p=><article className="project-card" key={p.name}><div className="project-thumb"><Globe size={32}/></div><div className="project-card-body"><span className="card-eyebrow">{p.type} PROJECT</span><h3>{p.name}</h3><p>{p.updated}</p><button onClick={()=>window.alert("Open this saved project from Website Studio using its Load Project action.")}>Project details <ArrowRight size={14}/></button></div></article>)}</div>:<div className="library-empty"><FolderOpen size={42}/><h3>No saved {filter==="All"?"projects":filter.toLowerCase()+" projects"} yet</h3><p>Save a project from a studio and it will appear in this library.</p><button className="primary-action" onClick={()=>window.dispatchEvent(new CustomEvent("acu-open-studio",{detail:"Website Studio"}))}>Explore Website Studio <ArrowRight size={15}/></button></div>}
 </StudioShell>;
}

function EarningsPage() {
 return <StudioShell kind="Earnings Dashboard" icon={CircleDollarSign} subtitle="A transparent view of creator revenue, payouts and transaction activity." accent="earnings-module">
  <div className="earnings-banner"><div><span className="acu-kicker">CREATOR FINANCE CENTER</span><h2>Your creator earnings, in one place.</h2><p>Revenue figures will appear when monetization and payment processing are connected.</p></div><CircleDollarSign size={74}/></div>
  <div className="earnings-metrics"><div><small>AVAILABLE BALANCE</small><strong>—</strong><span>Not connected</span></div><div><small>LIFETIME EARNINGS</small><strong>—</strong><span>Awaiting transactions</span></div><div><small>PENDING PAYOUT</small><strong>—</strong><span>No payout data</span></div></div>
  <div className="module-card"><div className="panel-top"><div><div className="card-eyebrow">TRANSACTION HISTORY</div><h3>Recent activity</h3></div><span className="preview-status">NO DATA YET</span></div><div className="table-empty"><CircleDollarSign size={30}/><strong>No transactions to display</strong><p>Real payment records will show here after the payment system is configured.</p></div></div>
  <div className="earnings-note"><LockKeyhole size={17}/> Earnings and payout amounts are never estimated or fabricated. Only verified payment records should appear here.</div>
 </StudioShell>;
}

function AssistantPage() {
 const [messages,setMessages]=React.useState([{role:"assistant",text:"Hello! I can help you plan a website, app or game. Tell me what you want to build."}]);
 const [value,setValue]=React.useState("");
 const send=()=>{if(!value.trim())return;setMessages(old=>[...old,{role:"user",text:value.trim()},{role:"assistant",text:"Your idea has been added to this session. Connect an AI provider in AI Studio to enable live model responses."}]);setValue("");};
 return <StudioShell kind="AI Assistant" icon={Bot} subtitle="Your project companion for planning, troubleshooting and creative direction." accent="assistant-module">
  <div className="assistant-layout"><aside className="assistant-tools"><span className="card-eyebrow">QUICK PROMPTS</span>{["Plan a website","Design a mobile app","Create a game concept","Review my project","Explain an error"].map(x=><button key={x} onClick={()=>setValue(x)}><Sparkles size={15}/>{x}</button>)}</aside><div className="assistant-chat"><div className="chat-head"><div className="chat-avatar"><Bot/></div><div><strong>Universe Assistant</strong><small><span className="live-dot"/> Workspace session</small></div><span className="chat-label">AI COMPANION</span></div><div className="chat-messages">{messages.map((m,i)=><div className={"chat-bubble "+m.role} key={i}>{m.role==="assistant"&&<Bot size={16}/>}<p>{m.text}</p></div>)}</div><div className="chat-compose"><textarea value={value} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} placeholder="Describe what you need help with..."/><button onClick={send} disabled={!value.trim()}><Send size={17}/></button></div><small className="chat-disclaimer">Session notes are local to this page. Live AI replies require a configured provider.</small></div></div>
 </StudioShell>;
}

function SettingsPage() {
 const [theme,setTheme]=React.useState("Dark");const [motion,setMotion]=React.useState(true);const [updates,setUpdates]=React.useState(true);
 return <StudioShell kind="Settings" icon={Settings} subtitle="Control your workspace appearance and personal preferences." accent="settings-module">
  <div className="settings-layout"><aside className="settings-nav"><button className="selected"><SlidersHorizontal/> General preferences</button><button><LockKeyhole/> Privacy & security</button><button><Bell/> Notifications</button></aside><div className="settings-content"><div className="module-card"><div className="card-eyebrow">APPEARANCE</div><h3>Workspace theme</h3><p>Choose the visual mode for your workspace.</p><div className="theme-options"><button className={theme==="Dark"?"selected":""} onClick={()=>setTheme("Dark")}><span className="theme-swatch dark-swatch"/>Dark</button><button className={theme==="Light"?"selected":""} onClick={()=>setTheme("Light")}><span className="theme-swatch light-swatch"/>Light</button><button className={theme==="System"?"selected":""} onClick={()=>setTheme("System")}><span className="theme-swatch system-swatch"/>System</button></div><div className="setting-row"><div><strong>Reduce motion</strong><small>Limit interface animations.</small></div><input type="checkbox" checked={!motion} onChange={e=>setMotion(!e.target.checked)}/></div></div><div className="module-card"><div className="card-eyebrow">COMMUNICATION</div><h3>Notifications</h3><div className="setting-row"><div><strong>Product updates</strong><small>Receive important workspace updates.</small></div><input type="checkbox" checked={updates} onChange={e=>setUpdates(e.target.checked)}/></div></div><div className="settings-footnote"><LockKeyhole size={16}/> Account security and password controls are managed through the connected account system.</div></div></div>
 </StudioShell>;
}

function HelpPage() {
 const [topic,setTopic]=React.useState("Website Studio");const [message,setMessage]=React.useState("");
 return <StudioShell kind="Help & Support" icon={LifeBuoy} subtitle="Find guidance for your workspace and prepare a support request." accent="help-module">
  <div className="help-hero"><div><span className="acu-kicker">WE ARE HERE TO HELP</span><h2>What can we help you solve?</h2><p>Choose the area you need help with and describe the issue.</p></div><LifeBuoy size={70}/></div>
  <div className="help-grid"><div className="module-card"><div className="card-eyebrow">SUPPORT REQUEST</div><label>Which area do you need help with?</label><select value={topic} onChange={e=>setTopic(e.target.value)}>{["Website Studio","Game Studio","App Studio","AI Studio","Account & Login","Payments & Earnings","Other"].map(x=><option key={x}>{x}</option>)}</select><label>Describe your question</label><textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us what happened and what you expected..."/><button className="primary-action" disabled={!message.trim()} onClick={()=>window.location.href="mailto:support@ai-creation-universe.com?subject="+encodeURIComponent("Support: "+topic)+"&body="+encodeURIComponent(message)}>Prepare email request <Send size={15}/></button><small className="form-note">This opens your email app; no support ticket is submitted automatically.</small></div><div className="help-links"><div className="card-eyebrow">POPULAR HELP TOPICS</div>{[{t:"Getting started",d:"Understand the workspace and studios",i:Rocket},{t:"Saving projects",d:"Keep your creative work organized",i:FolderOpen},{t:"Account & access",d:"Login and profile guidance",i:UserCircle},{t:"AI provider setup",d:"API keys and model availability",i:Cpu}].map(x=><div className="help-topic" key={x.t}><x.i/><div><strong>{x.t}</strong><small>{x.d}</small></div><ChevronRight/></div>)}</div></div>
 </StudioShell>;
}

function App() {
 const [active,setActive]=React.useState("Overview");
 const [mobileNav,setMobileNav]=React.useState(false);
 React.useEffect(()=>{const handler=e=>setActive(e.detail);window.addEventListener("acu-open-studio",handler);return()=>window.removeEventListener("acu-open-studio",handler);},[]);
 const activeIcon=menu.find(x=>x.name===active)?.icon||LayoutDashboard;
 const PageIcon=activeIcon;
 const renderPage=()=>{
  if(active==="Overview")return <HeroDashboard setActive={setActive}/>;
  if(active==="Website Studio")return <WebsiteStudio onBack={()=>setActive("Overview")}/>;
  if(active==="Admin Dashboard")return <AdminDashboard onBack={()=>setActive("Overview")}/>;
  if(active==="Player Account")return <PlayerAuth onBack={()=>setActive("Overview")}/>;
  if(active==="Game Studio")return <GameStudio/>;
  if(active==="App Studio")return <AppStudio/>;
  if(active==="AI Studio")return <AIStudio/>;
  if(active==="My Projects")return <ProjectsPage/>;
  if(active==="Earnings Dashboard")return <EarningsPage/>;
  if(active==="AI Assistant")return <AssistantPage/>;
  if(active==="Settings")return <SettingsPage/>;
  return <HelpPage/>;
 };
 return <div className="acu-app">
  <aside className={"acu-sidebar "+(mobileNav?"mobile-open":"")}><div className="acu-brand"><div className="brand-symbol"><Sparkles/></div><div><strong>AI CREATION</strong><span>UNIVERSE</span></div><button className="mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div><div className="sidebar-workspace"><span className="workspace-avatar">A</span><div><strong>Creator Workspace</strong><small>Personal account</small></div><ChevronRight size={15}/></div><nav className="acu-nav">{["WORKSPACE","CREATE","MANAGE","ACCOUNT"].map(group=><div className="nav-group" key={group}><span className="nav-group-label">{group}</span>{menu.filter(x=>x.group===group).map(item=>{const Icon=item.icon;return <button key={item.name} className={active===item.name?"acu-nav-item active":"acu-nav-item"} onClick={()=>{setActive(item.name);setMobileNav(false);}}><Icon size={18}/><span>{item.name}</span>{active===item.name&&<i/>}</button>})}</div>)}</nav><div className="sidebar-bottom-new"><div className="upgrade-mini"><Crown size={19}/><strong>Unlock more possibilities</strong><p>Explore advanced creation capabilities.</p><button onClick={()=>setActive("AI Studio")}>Explore AI Studio <ArrowRight size={14}/></button></div><div className="sidebar-user"><div className="user-initial">AU</div><div><strong>Creator</strong><small>Free Workspace</small></div><Settings size={16} onClick={()=>setActive("Settings")}/></div></div></aside>
  {mobileNav&&<button className="nav-backdrop" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
  <main className="acu-main"><header className="acu-topbar"><div className="topbar-left"><button className="mobile-menu-button" onClick={()=>setMobileNav(true)}><Menu/></button><span className="top-crumb">Workspace</span><ChevronRight size={14}/><strong>{active}</strong></div><div className="topbar-right"><span className="system-status"><i/> Systems ready</span><button className="top-icon-button" aria-label="Notifications"><Bell size={17}/></button><div className="top-user">AU</div></div></header><div className="acu-content">{renderPage()}<footer className="acu-footer">© 2026 AI Creation Universe <span>•</span> Imagine without limits.</footer></div></main>
 </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
