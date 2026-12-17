import React from "react";
import { createRoot } from "react-dom/client";
import {
  Sparkles, Globe, Gamepad2, Smartphone, FolderOpen, LayoutDashboard,
  Settings, ArrowRight, Crown, WandSparkles, ShieldCheck, UserCircle,
  CircleDollarSign, LifeBuoy, Bot, Code2, Layers3, Search, Bell,
  Plus, Rocket, Monitor, Palette, MessageSquare, Download, Clock3,
  CheckCircle2, CircleHelp, Send, ChevronRight, Zap, Cpu, Database,
  LockKeyhole, SlidersHorizontal, ExternalLink, RefreshCw, Menu, X,
  Video, Image as ImageIcon, AudioLines, CreditCard, Wand2,
  LayoutTemplate, Store, BarChart3
} from "lucide-react";
const WebsiteStudio = React.lazy(() => import("./WebsiteStudio"));
const PlatformAccount = React.lazy(() => import("./PlatformAccount"));
import DashboardHome from "./DashboardHome";
import WorkspacePages from "./WorkspacePages";
import PremiumPlans from "./PremiumPlans";
import "./style.css";

const menu = [
  { name: "Overview", icon: LayoutDashboard, group: "WORKSPACE" },
  { name: "Website Studio", icon: Globe, group: "CREATE" },
  { name: "Game Studio", icon: Gamepad2, group: "CREATE" },
  { name: "App Studio", icon: Smartphone, group: "CREATE" },
  { name: "AI Studio", icon: Cpu, group: "CREATE" },
  { name: "AI Video Studio", icon: Video, group: "CREATE" },
  { name: "AI Image Studio", icon: ImageIcon, group: "CREATE" },
  { name: "AI Voice Studio", icon: AudioLines, group: "CREATE" },
  { name: "My Projects", icon: FolderOpen, group: "MANAGE" },
  { name: "Earnings Dashboard", icon: CircleDollarSign, group: "MANAGE" },
  { name: "Premium Plans", icon: Crown, group: "MANAGE" },
  { name: "Templates", icon: LayoutTemplate, group: "MANAGE" },
  { name: "Marketplace", icon: Store, group: "MANAGE" },
  { name: "Analytics", icon: BarChart3, group: "MANAGE" },
  { name: "AI Assistant", icon: Bot, group: "MANAGE" },
  { name: "My Account", icon: UserCircle, group: "ACCOUNT" },
  { name: "Settings", icon: Settings, group: "ACCOUNT" },
  { name: "Help & Support", icon: LifeBuoy, group: "ACCOUNT" }
];

function RobotGlobe() {
  return <img
    className="robot-globe"
    src="/acu-hero-robot.svg"
    alt="Full-body futuristic AI robot presenting a glowing globe of Earth"
  />;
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
    <section className="media-universe-section">
      <div className="section-title-row"><div><span className="acu-kicker">AI CREATION TOOLS</span><h2>Bring every idea to life</h2><p>Dedicated workspaces for visual, video and audio creation.</p></div><span className="section-count">04 — 07</span></div>
      <div className="media-universe-grid">
        <button className="media-universe-card video" onClick={() => setActive("AI Video Studio")}><span className="media-card-icon"><Video/></span><span className="media-card-tag">VIDEO GENERATION</span><h3>AI Video Studio</h3><p>Generate short AI video clips from text prompts and download your results.</p><span className="media-card-link">Open Video Studio <ArrowRight size={15}/></span><div className="media-card-art"><Video/></div></button>
        <button className="media-universe-card image" onClick={() => setActive("AI Image Studio")}><span className="media-card-icon"><ImageIcon/></span><span className="media-card-tag">IMAGE GENERATION</span><h3>AI Image Studio</h3><p>Create original square AI images with Cloudflare Workers AI.</p><span className="media-card-link">Open Image Studio <ArrowRight size={15}/></span><div className="media-card-art"><ImageIcon/></div></button>
        <button className="media-universe-card voice" onClick={() => setActive("AI Voice Studio")}><span className="media-card-icon"><AudioLines/></span><span className="media-card-tag">VOICE & AUDIO</span><h3>AI Voice Studio</h3><p>Turn Hindi or English narration into natural speech and download the audio.</p><span className="media-card-link">Open Voice Studio <ArrowRight size={15}/></span><div className="media-card-art"><AudioLines/></div></button>
      </div>
      <div className="dashboard-premium-banner"><div className="premium-banner-icon"><Crown/></div><div><span className="acu-kicker">UNLOCK THE FULL UNIVERSE</span><h2>More power for your next big idea.</h2><p>Explore future Creator and Pro benefits, usage limits and premium tools.</p></div><button onClick={() => setActive("Premium Plans")}>Explore Premium <ArrowRight size={16}/></button></div>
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

function ProjectsPage({onNavigate}) {
  const [projects,setProjects]=React.useState([]);
  const [filter,setFilter]=React.useState("All");
  const [notice,setNotice]=React.useState("");
  const [loading,setLoading]=React.useState(true);
  const [loadError,setLoadError]=React.useState(false);
  const load=async()=>{
    setLoading(true);
    setLoadError(false);
    try{
      const saved=JSON.parse(localStorage.getItem("acu-website-projects")||"{}");
      const local=Object.entries(saved).map(([name,data])=>({name,type:"Website",updated:"Saved on this device",data,source:"local"}));
      let cloud=[];
      try{
        const { getPlatformSession } = await import("./platform-auth-client.js");
        const session=await getPlatformSession();
        if(session?.access_token){
          const response=await fetch("/api/account/projects",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
          const data=await response.json().catch(()=>({}));
          if(response.ok&&data.success)cloud=(data.projects||[]).map(project=>({...project,type:"Website",updated:"Cloud · "+new Date(project.updatedAt).toLocaleString(),source:"cloud"}));
          else if(response.status!==401)setNotice(data.error||"Account cloud projects could not be loaded.");
        }else setNotice("Sign in under My Account to access your account-wide cloud projects. Device-local projects are still shown.");
      }catch(error){setNotice(error.message||"Account project sync is not available in this environment.");}
      setProjects([...cloud,...local]);
      if(!cloud.length&&local.length)setNotice(old=>old||"Showing device-local projects. Sign in to sync projects across devices.");
    }catch{setLoadError(true);setNotice("Could not read locally saved projects.");}
    finally{setLoading(false);}
  };
  React.useEffect(()=>{load();},[]);
  const shown=filter==="All"?projects:projects.filter(p=>p.type===filter);
  const openCloudProject=projectId=>{
    localStorage.setItem("acu-open-account-project-id",projectId);
    onNavigate?.("Website Studio");
  };
  return <StudioShell kind="My Projects" icon={FolderOpen} subtitle="Your account-wide cloud projects and device-local creative work." accent="projects-module">
   <div className="project-toolbar"><div className="project-search"><Search size={17}/><span>Search your saved projects</span></div><button className="secondary-action" onClick={load} disabled={loading}><RefreshCw size={15}/> {loading?"Refreshing…":"Refresh library"}</button></div>
   <div className="project-filters">{["All","Website","App","Game"].map(x=><button key={x} className={filter===x?"selected":""} onClick={()=>setFilter(x)}>{x}</button>)}</div>
   {notice&&<p className="module-notice">{notice} <button className="text-action" onClick={()=>onNavigate?.("My Account")}>Open My Account</button></p>}
   {loading?<div className="library-empty" role="status" aria-live="polite"><RefreshCw size={30}/><h3>Loading your saved projects…</h3><p>Checking this device and your account cloud library.</p></div>:loadError?<div className="library-empty" role="alert"><FolderOpen size={42}/><h3>Could not load your projects</h3><p>Check your connection or saved browser data, then try again.</p><button className="primary-action" onClick={load}>Try again <RefreshCw size={15}/></button></div>:shown.length?<div className="project-grid">{shown.map((p,i)=><article className="project-card" key={(p.projectId||p.name)+"-"+i}><div className="project-thumb"><Globe size={32}/></div><div className="project-card-body"><span className="card-eyebrow">{p.type} · {p.source==="cloud"?"ACCOUNT CLOUD":"DEVICE LOCAL"}</span><h3>{p.name}</h3><p>{p.updated}</p>{p.source==="cloud"?<button onClick={()=>openCloudProject(p.projectId)}>Open in Website Studio <ArrowRight size={14}/></button>:<button onClick={()=>window.alert("This project is saved on this device. Open Website Studio and use Load Local.")}>Project details <ArrowRight size={14}/></button>}</div></article>)}</div>:projects.length?<div className="library-empty"><FolderOpen size={42}/><h3>No {filter.toLowerCase()} projects match</h3><p>Choose All to see every saved project, or create a new website.</p><button className="primary-action" onClick={()=>setFilter("All")}>Show all projects <ArrowRight size={15}/></button></div>:<div className="library-empty"><FolderOpen size={42}/><h3>No saved projects yet</h3><p>Start with Website Studio. Your saved work will appear here.</p><button className="primary-action" onClick={()=>onNavigate?.("Website Studio")}>Create your first website <ArrowRight size={15}/></button></div>}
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
  <div className="help-grid"><div className="module-card"><div className="card-eyebrow">SUPPORT REQUEST</div><label>Which area do you need help with?</label><select value={topic} onChange={e=>setTopic(e.target.value)}>{["Website Studio","Game Studio","App Studio","AI Studio","Account & Login","Payments & Earnings","Other"].map(x=><option key={x}>{x}</option>)}</select><label>Describe your question</label><textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us what happened and what you expected..."/><button className="primary-action" disabled={!message.trim()} onClick={()=>window.location.href="mailto:?subject="+encodeURIComponent("Support: "+topic)+"&body="+encodeURIComponent(message)}>Prepare email request <Send size={15}/></button><small className="form-note">This opens a draft in your email app; add the official support address before sending.</small></div><div className="help-links"><div className="card-eyebrow">POPULAR HELP TOPICS</div>{[{t:"Getting started",d:"Understand the workspace and studios",i:Rocket},{t:"Saving projects",d:"Keep your creative work organized",i:FolderOpen},{t:"Account & access",d:"Login and profile guidance",i:UserCircle},{t:"AI provider setup",d:"API keys and model availability",i:Cpu}].map(x=><div className="help-topic" key={x.t}><x.i/><div><strong>{x.t}</strong><small>{x.d}</small></div><ChevronRight/></div>)}</div></div>
 </StudioShell>;
}

function MediaStudio({kind}) {
 const configs={
  "AI Video Studio":{icon:Video,accent:"video",eyebrow:"MOTION CREATION WORKSPACE",title:"Turn a scene into a video.",desc:"Generate a 6-second short video from a text prompt using the connected Gemini video model.",placeholder:"Describe the scene, camera movement, subject, lighting and mood...",formats:["16:9 Landscape","9:16 Portrait"],lengths:["Draft 360p","Standard 720p"],voice:"Kore"},
  "AI Image Studio":{icon:ImageIcon,accent:"image",eyebrow:"VISUAL GENERATION WORKSPACE",title:"Create the image you imagine.",desc:"Create original square visuals with Cloudflare Workers AI and its free daily usage allowance.",placeholder:"Describe the subject, composition, lighting, style and details...",formats:["1:1 Square"],lengths:["1K"],voice:"Kore"},
  "AI Voice Studio":{icon:AudioLines,accent:"voice",eyebrow:"VOICE & NARRATION WORKSPACE",title:"Give your words a voice.",desc:"Convert narration into natural speech with controllable delivery and voice selection.",placeholder:"Paste the narration or script you want to turn into speech...",formats:["Kore — warm female","Puck — upbeat male","Charon — deep male","Aoede — expressive female","Fenrir — bold male","Zephyr — bright female"],lengths:["Natural narration","Warm and emotional","Dramatic storytelling","Calm and soothing"],voice:"Kore"}
 };
 const c=configs[kind]||configs["AI Image Studio"]; const Icon=c.icon;
 const [prompt,setPrompt]=React.useState(""); const [format,setFormat]=React.useState(c.formats[0]); const [style,setStyle]=React.useState(c.lengths[0]); const [loading,setLoading]=React.useState(false); const [error,setError]=React.useState(""); const [result,setResult]=React.useState(null); const [service,setService]=React.useState(null); const [progress,setProgress]=React.useState("");
  React.useEffect(()=>{let active=true;fetch("/api/media").then(r=>r.json()).then(data=>{if(active)setService(data.configured||{});}).catch(()=>{if(active)setService({});});return()=>{active=false;};},[]);
  const serviceKey=kind==="AI Image Studio"?"image":kind==="AI Video Studio"?"video":"voice";
  const providerReady=Boolean(service?.[serviceKey]);
 const aspect=({"1:1 Square":"1:1","16:9 Landscape":"16:9","9:16 Portrait":"9:16","4:3":"4:3","3:2":"3:2"})[format]||"16:9";
 const voice=(format.split(" — ")[0]||"Kore").trim();
 async function generate(){if(!prompt.trim()||loading||!providerReady)return;setLoading(true);setError("");setProgress("");setResult(null);try{const response=await fetch("/api/media",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:kind==="AI Video Studio"?"video":kind==="AI Voice Studio"?"voice":"image",prompt:prompt.trim(),aspectRatio:aspect,resolution:style.includes("360p")?"360p":style.includes("720p")?"720p":style,voice,voiceStyle:style})});let data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||"Generation failed.");if(data.status==="processing"&&data.interactionId){let complete=false;setProgress("Video render started. Waiting for the finished clip…");for(let attempt=0;attempt<90;attempt++){await new Promise(resolve=>setTimeout(resolve,5000));setProgress("Video is rendering… "+Math.min((attempt+1)*5,450)+" seconds elapsed.");const poll=await fetch("/api/media?id="+encodeURIComponent(data.interactionId));const polled=await poll.json();if(!poll.ok||!polled.success)throw new Error(polled.error||"Could not check video progress.");if(polled.status==="completed"&&polled.data){data=polled;complete=true;break;}}if(!complete)throw new Error("Video is still processing. Please retry later; the job may continue on the provider.");}if(!data.data)throw new Error("Provider did not return a completed media file.");setResult(data);const key="acu-media-history";let history=[];try{history=JSON.parse(localStorage.getItem(key)||"[]")}catch{}history.unshift({id:Date.now(),kind,prompt:prompt.trim(),createdAt:new Date().toISOString(),mimeType:data.mimeType,mediaType:data.type});try{localStorage.setItem(key,JSON.stringify(history.slice(0,5)));}catch{/* Storage can be unavailable or full; the generated result remains available in this session. */}}catch(e){setError(e.message||"Could not generate media. Please try again.");}finally{setLoading(false);setProgress("");}}
 const dataUrl=result?("data:"+(result.mimeType||"application/octet-stream")+";base64,"+result.data):"";
 return <StudioShell kind={kind} icon={Icon} subtitle={c.desc} accent={"media-module "+c.accent}>
  <div className="media-studio-hero"><div><span className="acu-kicker">{c.eyebrow}</span><h2>{c.title}</h2><p>{c.desc}</p><div className="media-capabilities"><span>{providerReady?<CheckCircle2/>:<CircleHelp/>} {service===null?"Checking provider…":providerReady?"Provider connected":"Provider setup required"}</span><span><CheckCircle2/> Preview & download</span><span><LockKeyhole/> {kind==="AI Image Studio"?"Cloudflare AI binding":"Server-side API key"}</span></div></div><div className="media-hero-art"><Icon size={74}/><span/></div></div>
  <div className="media-studio-layout"><div className="module-card media-prompt-card"><div className="card-eyebrow">01 / CREATION PROMPT</div><label>{kind==="AI Voice Studio"?"Narration text":"Describe what you want to create"}</label><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={c.placeholder}/><div className="media-field-grid"><div><label>{kind==="AI Voice Studio"?"Voice":"Aspect ratio"}</label><select value={format} onChange={e=>setFormat(e.target.value)}>{c.formats.map(x=><option key={x}>{x}</option>)}</select></div><div><label>{kind==="AI Voice Studio"?"Delivery style":kind==="AI Video Studio"?"Render resolution":"Image resolution"}</label><select value={style} onChange={e=>setStyle(e.target.value)}>{c.lengths.map(x=><option key={x}>{x}</option>)}</select></div></div><button className="primary-action" disabled={!prompt.trim()||loading||!providerReady} onClick={generate}>{loading?"Generating…":kind==="AI Voice Studio"?"Generate Voice":kind==="AI Video Studio"?"Generate Video":"Generate Image"} <WandSparkles size={16}/></button>{loading&&<p className="media-progress-note">{progress||"Your request is being processed by the connected provider."}</p>}{error&&<p className="media-error-notice"><CircleHelp size={16}/>{error}</p>}</div>
   <aside className="media-status-panel"><div className="media-status-orb"><Icon size={30}/></div><span className="card-eyebrow">GENERATION ENGINE</span><h3>{kind==="AI Image Studio"?"Cloudflare Workers AI":"Google Gemini API"}</h3><p>{kind==="AI Image Studio"?"Image generation uses the Cloudflare AI binding; no Gemini image API key is needed.":"The Gemini API key stays on the Cloudflare server."} Generated files are returned to this browser. Recent activity details are saved locally on this device.</p><div className="media-status-row"><span>Model</span><b>{kind==="AI Video Studio"?"Gemini Omni 1.2 Flash":kind==="AI Voice Studio"?"Gemini 3.8 Flash-Lite TTS":"FLUX.1 schnell"}</b></div><div className="media-status-row"><span>Credential</span><b>{kind==="AI Image Studio"?"Cloudflare AI binding":"GEMINI_API_KEY"}</b></div><div className="media-status-row"><span>Current request</span><b className={loading?"status-warning":providerReady?"status-ready":"status-warning"}>{loading?"Processing":result?"Completed":service===null?"Checking":providerReady?"Ready to test":"Setup required"}</b></div><small>{kind==="AI Image Studio"?"Cloudflare Workers AI includes 10,000 free neurons per day across the account. Image generation is limited to 5 requests per IP each day; Free-plan requests stop when the daily allowance is exhausted.":kind==="AI Voice Studio"?"Gemini Flash-Lite TTS has a free tier subject to model quotas. Voice generation is limited to 5 requests per IP each day. Add GEMINI_API_KEY as a Cloudflare secret.":"Video generation creates 6-second clips, is limited to 1 request per IP each day, and requires eligible paid Gemini API access. Add GEMINI_API_KEY as a Cloudflare secret."}</small></aside>
  </div>
  {result&&<section className="media-result-panel"><div className="panel-top"><div><span className="acu-kicker">GENERATION RESULT</span><h3>Your {result.type} is ready</h3></div><a className="media-download-link" href={dataUrl} download={"acu-generated-"+result.type+(result.type==="image"?".jpg":result.type==="video"?".mp4":".wav")}><Download size={15}/> Download</a></div>{result.type==="image"?<img className="media-result-image" src={dataUrl} alt="AI generated image"/>:result.type==="video"?<video className="media-result-video" src={dataUrl} controls playsInline/>:<audio className="media-result-audio" src={dataUrl} controls/>}<p className="media-result-meta">Generated with {result.model||"Gemini"} · {result.mimeType}</p></section>}
 </StudioShell>;
}

function PremiumPage() {
 const [billing,setBilling]=React.useState("Monthly");
 const plans=[{name:"Free",tag:"Start creating",features:["Access to workspace dashboard","Website Studio starter workflow","Local project briefs","Basic account workspace"]},{name:"Creator",tag:"For regular creators",features:["Higher AI creation allowances","AI Image, Video and Voice tools","Cloud project storage","Priority generation queue"]},{name:"Pro",tag:"For power users",features:["Highest available usage limits","Advanced AI model options","Team and collaboration tools","Priority support and exports"]}];
 return <StudioShell kind="Premium Plans" icon={Crown} subtitle="Compare membership levels and understand what unlocks as the platform grows." accent="premium-module">
  <div className="premium-page-hero"><div><span className="acu-kicker">MEMBERSHIP & BILLING</span><h2>Choose how far you want to create.</h2><p>Plan features are displayed for product planning. Checkout will activate only after the payment gateway is configured and verified.</p></div><Crown size={76}/></div>
  <div className="premium-billing-toggle"><span>Plan pricing and monthly/yearly billing will be published after payment gateway verification. No subscription can be purchased yet.</span></div>
  <div className="premium-plan-grid">{plans.map((p,i)=><article className={"premium-plan-card "+(i===1?"featured":"")} key={p.name}><span className="card-eyebrow">0{i+1} / MEMBERSHIP</span><h3>{p.name}</h3><p>{p.tag}</p><div className="premium-price">{i===0?"Free":"Pricing to be announced"}<small>{i===0?"":"Gateway setup pending"}</small></div><ul>{p.features.map(f=><li key={f}><CheckCircle2 size={16}/>{f}</li>)}</ul><button className={i===0?"secondary-action":"primary-action"} disabled>{i===0?"Current entry plan":"Checkout not configured"}</button></article>)}</div>
  <div className="premium-setup-note"><LockKeyhole/><div><strong>Paid checkout is safely locked until setup is complete</strong><p>These are planned membership tiers, not active paid subscriptions. Payments will only be enabled after a gateway account, server-side order verification, signed webhooks, refund handling and end-to-end production tests are configured.</p></div><button className="secondary-action" onClick={()=>window.dispatchEvent(new CustomEvent("acu-open-studio",{detail:"Help & Support"}))}>Ask about Premium</button></div>
 </StudioShell>;
}

function App() {
 const [active,setActive]=React.useState("Overview");
 const [mobileNav,setMobileNav]=React.useState(false);
 const [prompt,setPrompt]=React.useState("");
 React.useEffect(()=>{const handler=e=>setActive(e.detail);window.addEventListener("acu-open-studio",handler);return()=>window.removeEventListener("acu-open-studio",handler);},[]);
 const activeIcon=menu.find(x=>x.name===active)?.icon||LayoutDashboard;
 const PageIcon=activeIcon;
 const renderPage=()=>{
  if(active==="Overview")return <DashboardHome onNavigate={setActive} prompt={prompt} setPrompt={setPrompt}/>;
  if(active==="Website Studio")return <React.Suspense fallback={<div role="status" aria-live="polite" style={{padding:"24px"}}>Loading Website Studio…</div>}><WebsiteStudio onBack={()=>setActive("Overview")}/></React.Suspense>;
  if(active==="My Account")return <React.Suspense fallback={<div role="status" aria-live="polite" style={{padding:"24px"}}>Loading account…</div>}><PlatformAccount/></React.Suspense>;
  if(active==="Game Studio")return <GameStudio/>;
  if(active==="App Studio")return <AppStudio/>;
  if(active==="AI Studio")return <AIStudio/>;
  if(active==="AI Video Studio"||active==="AI Image Studio"||active==="AI Voice Studio")return <MediaStudio kind={active}/>;
  if(active==="Premium Plans")return <PremiumPlans/>;
  if(active==="My Projects")return <ProjectsPage onNavigate={setActive}/>;
  if(active==="Earnings Dashboard")return <EarningsPage/>;
  if(active==="AI Assistant")return <AssistantPage/>;
  if(active==="Settings")return <SettingsPage/>;
  if(active==="Templates"||active==="Marketplace"||active==="Analytics")return <WorkspacePages page={active} onNavigate={setActive}/>;
  return <HelpPage/>;
 };
 return <div className="acu-app">
  <aside className={"acu-sidebar "+(mobileNav?"mobile-open":"")}><div className="acu-brand"><div className="brand-symbol"><Sparkles/></div><div><strong>AI CREATION</strong><span>UNIVERSE</span></div><button className="mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div><div className="sidebar-workspace"><span className="workspace-avatar">A</span><div><strong>Creator Workspace</strong><small>Personal account</small></div><ChevronRight size={15}/></div><nav className="acu-nav">{["WORKSPACE","CREATE","MANAGE","ACCOUNT"].map(group=><div className="nav-group" key={group}><span className="nav-group-label">{group}</span>{menu.filter(x=>x.group===group).map(item=>{const Icon=item.icon;return <button key={item.name} className={active===item.name?"acu-nav-item active":"acu-nav-item"} onClick={()=>{setActive(item.name);setMobileNav(false);}}><Icon size={18}/><span>{item.name}</span>{active===item.name&&<i/>}</button>})}</div>)}</nav><div className="sidebar-bottom-new"><div className="upgrade-mini"><Crown size={19}/><strong>Unlock more possibilities</strong><p>Explore advanced creation capabilities.</p><button onClick={()=>setActive("AI Studio")}>Explore AI Studio <ArrowRight size={14}/></button></div><div className="sidebar-user"><div className="user-initial">AU</div><div><strong>Creator</strong><small>Free Workspace</small></div><Settings size={16} onClick={()=>setActive("Settings")}/></div></div></aside>
  {mobileNav&&<button className="nav-backdrop" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
  <main className="acu-main"><header className="acu-topbar"><div className="topbar-left"><button className="mobile-menu-button" onClick={()=>setMobileNav(true)}><Menu/></button><span className="top-crumb">Workspace</span><ChevronRight size={14}/><strong>{active}</strong></div><div className="topbar-right"><span className="system-status"><i/> Systems ready</span><button className="top-icon-button" aria-label="Notifications"><Bell size={17}/></button><div className="top-user">AU</div></div></header><div className="acu-content">{renderPage()}<footer className="acu-footer">© 2026 AI Creation Universe <span>•</span> Imagine without limits.</footer></div></main>
 </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
