import React from "react";
import {
  Sparkles, Gamepad2, Smartphone, FolderOpen, WandSparkles, LayoutTemplate,
  Store, BarChart3, Wallet, CircleHelp, Settings, ArrowRight, Plus, Search,
  Clock3, Layers3, Rocket, ShieldCheck, Image, Code2, Globe, UploadCloud,
  MessageCircle, BookOpen, LifeBuoy, LockKeyhole, Bell, Palette, MonitorSmartphone,
  FileCode2, Play, Puzzle, Zap, CheckCircle2, Construction, ExternalLink
} from "lucide-react";

const config = {
  "Game Studio": { icon: Gamepad2, eyebrow:"INTERACTIVE WORLD BUILDER", title:"Build worlds worth playing.", description:"A dedicated creative space for shaping game concepts, mechanics and interactive experiences.", tone:"blue", features:[["2D Game Workspace","Plan scenes, levels and gameplay systems",Gamepad2],["3D World Concepts","Explore environments, objects and world design",Layers3],["Game Publishing","Prepare projects for testing and release",Rocket]], state:"Advanced game creation tools are still being developed." },
  "App Studio": { icon: Smartphone, eyebrow:"MOBILE APP CREATION", title:"Turn app ideas into experiences.", description:"Plan mobile products, explore interface patterns and prepare app projects for the next build stage.", tone:"cyan", features:[["App Interface Builder","Structure screens and navigation",MonitorSmartphone],["Component Library","Organise reusable interface elements",Puzzle],["Build & Release","Prepare Android app release workflows",Rocket]], state:"The full app builder and APK/AAB export workflow are still in development." },
  "My Projects": { icon: FolderOpen, eyebrow:"YOUR CREATIVE LIBRARY", title:"Every creation, in one place.", description:"A home for your websites, games, apps and other creative work.", tone:"violet", features:[["Website Projects","Open saved Website Studio projects",Globe],["Game Projects","Your future game workspace",Gamepad2],["App Projects","Your future app workspace",Smartphone]], state:"Your connected project library will appear here as project storage is integrated." },
  "AI Assistant": { icon: WandSparkles, eyebrow:"YOUR CREATIVE COPILOT", title:"Start with an idea. Shape it with AI.", description:"Describe what you want to create and choose the right creative direction.", tone:"violet", features:[["Website ideas","Plan a site structure and content",Globe],["Game concepts","Explore mechanics and worlds",Gamepad2],["App concepts","Outline screens and user journeys",Smartphone]], state:"AI generation is available only where a provider and workflow are connected. More assistant tools are being integrated." },
  "Templates": { icon: LayoutTemplate, eyebrow:"CURATED STARTING POINTS", title:"A head start for every idea.", description:"Browse structured starting points for your next digital project.", tone:"blue", features:[["Business & Agency","Professional business website direction",Globe],["Portfolio & Creator","Showcase work and personal brands",Palette],["SaaS & Product","Product-focused landing page direction",Code2]], state:"Website Studio currently includes its own starter templates. A unified cross-studio template library is in development." },
  "Marketplace": { icon: Store, eyebrow:"CREATOR MARKETPLACE", title:"Discover tools for your next build.", description:"A future home for templates, assets, components and creator resources.", tone:"pink", features:[["Website Assets","Design resources and components",Image],["Game Assets","Worlds, objects and game resources",Gamepad2],["App UI Kits","Mobile interface resources",Smartphone]], state:"Marketplace listings, creator publishing and purchases are not yet connected." },
  "Analytics": { icon: BarChart3, eyebrow:"WORKSPACE INSIGHTS", title:"Understand your creative progress.", description:"A unified place for project activity, publishing health and usage insights.", tone:"cyan", features:[["Project Activity","Track project-level events when connected",Clock3],["Publishing Health","Review deployment and release status",Rocket],["Usage Insights","Understand AI and workspace usage",Zap]], state:"Live analytics will appear when account, project and usage event tracking are connected. No sample metrics are shown." },
  "Earnings": { icon: Wallet, eyebrow:"CREATOR ECONOMY", title:"Your creator business, organised.", description:"A future workspace for revenue, payouts, subscriptions and marketplace sales.", tone:"gold", features:[["Revenue Overview","View verified earnings when available",BarChart3],["Payout Settings","Manage supported payout details",Wallet],["Sales & Orders","Review marketplace transactions",Store]], state:"Payments, subscriptions and payouts are not connected yet. No earnings or balances are being displayed as real." },
  "Help & Support": { icon: CircleHelp, eyebrow:"WE'RE HERE TO HELP", title:"Find your way forward.", description:"Get guidance for studios, projects, account access and platform setup.", tone:"blue", features:[["Getting Started","Learn the workspace basics",BookOpen],["Account & Security","Understand account access and safety",ShieldCheck],["Contact Support","Support channels will appear here",MessageCircle]], state:"A support ticket and knowledge-base system is still being integrated." },
  "Settings": { icon: Settings, eyebrow:"WORKSPACE PREFERENCES", title:"Make your workspace yours.", description:"Account, appearance, security and workspace preferences.", tone:"violet", features:[["Appearance","Visual preferences and theme",Palette],["Notifications","Choose the updates you receive",Bell],["Security","Account and session controls",LockKeyhole]], state:"Settings shown here are a design workspace. Persistent preference controls will be connected in a later step." }
};

function Banner({icon:Icon,eyebrow,title,description,tone="violet",action}) {
  return <section className={`ws-hero ${tone}`}><div className="ws-hero-copy"><span className="ws-eyebrow"><i/>{eyebrow}</span><h1>{title}</h1><p>{description}</p>{action}</div><div className="ws-hero-art"><div className="ws-art-orbit"/><div className="ws-art-orbit second"/><div className="ws-art-icon"><Icon size={84} strokeWidth={1.2}/></div><span className="ws-art-spark spark-a">✦</span><span className="ws-art-spark spark-b">✧</span></div></section>;
}

export default function WorkspacePages({page,onNavigate}) {
 const data=config[page]; const [query,setQuery]=React.useState("");
 if(!data) return null;
 const Icon=data.icon;
 return <div className="ws-page">
  <div className="ws-breadcrumb"><span>AI CREATION UNIVERSE</span><b>/</b>{page}</div>
  <Banner {...data} icon={Icon}/>
  <div className="ws-page-heading"><div><span className="ws-eyebrow">EXPLORE YOUR WORKSPACE</span><h2>{page==="My Projects"?"Your projects":page==="AI Assistant"?"Choose a creative direction":page+" workspace"}</h2><p>Designed to help you move from idea to execution.</p></div>
   {page==="My Projects"&&<button className="ws-action" onClick={()=>onNavigate("Website Studio")}><Plus size={17}/> New Website Project</button>}
   {page==="AI Assistant"&&<button className="ws-action" onClick={()=>onNavigate("Website Studio")}><WandSparkles size={17}/> Open Website Studio</button>}
  </div>
  {page==="My Projects"&&<div className="ws-search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search your projects"/></div>}
  <div className="ws-feature-grid">{data.features.map(([title,desc,FeatureIcon],i)=><article className="ws-feature-card" key={title}><div className="ws-feature-top"><span className="ws-feature-icon"><FeatureIcon size={23}/></span><span className="ws-feature-number">0{i+1}</span></div><h3>{title}</h3><p>{desc}</p><div className="ws-feature-bottom"><span>WORKSPACE MODULE</span><ArrowRight size={17}/></div></article>)}</div>
  <section className="ws-status-panel"><div className="ws-status-icon"><Construction size={22}/></div><div><span className="ws-eyebrow">DEVELOPMENT STATUS</span><h3>Built step by step, with real functionality.</h3><p>{data.state}</p></div><span className="ws-status-chip">IN PROGRESS</span></section>
  <section className="ws-quick-links"><div><span className="ws-eyebrow">KEEP CREATING</span><h3>Continue in another studio</h3></div><button onClick={()=>onNavigate("Website Studio")}><Globe size={18}/> Website Studio <ArrowRight size={15}/></button><button onClick={()=>onNavigate("Game Studio")}><Gamepad2 size={18}/> Game Studio <ArrowRight size={15}/></button><button onClick={()=>onNavigate("App Studio")}><Smartphone size={18}/> App Studio <ArrowRight size={15}/></button></section>
 </div>;
}
