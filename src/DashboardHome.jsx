import React from "react";
import {
  Sparkles, Globe, Gamepad2, Smartphone, Image, Video, AudioLines,
  Code2, WandSparkles, LayoutTemplate, ArrowRight, PlayCircle, Zap,
  Crown, Compass, Layers3, ShieldCheck, Cloud, Palette, FileText
} from "lucide-react";

const studios = [
  { title: "Website Studio", text: "Design and publish beautiful, responsive websites with a powerful visual workspace.", icon: Globe, tone: "violet", art: "browser", tag: "BUILD WEBSITES" },
  { title: "Game Studio", text: "Bring interactive worlds and game ideas to life in your creative workspace.", icon: Gamepad2, tone: "blue", art: "game", tag: "CREATE GAMES" },
  { title: "App Studio", text: "Shape mobile app experiences for the platforms you want to reach.", icon: Smartphone, tone: "cyan", art: "phone", tag: "BUILD APPS", status: "IN DEVELOPMENT" }
];

const tools = [
  { title: "AI Image Studio", sub: "Visual creation", icon: Image, tone: "pink" },
  { title: "AI Video Studio", sub: "Video workflows", icon: Video, tone: "blue" },
  { title: "AI Voice Studio", sub: "Audio creation", icon: AudioLines, tone: "cyan" },
  { title: "AI Code Assistant", sub: "Build with AI", icon: Code2, tone: "violet" },
  { title: "Template Library", sub: "Ready-made starts", icon: LayoutTemplate, tone: "gold" },
  { title: "Creative Assistant", sub: "Ideas to action", icon: WandSparkles, tone: "pink" },
  { title: "Design Workspace", sub: "Colors and layouts", icon: Palette, tone: "cyan" },
  { title: "Project Library", sub: "Your creations", icon: Layers3, tone: "blue" }
];

export default function DashboardHome({ onNavigate, prompt, setPrompt }) {
  return (
    <div className="acu-dashboard">
      <section className="acu-hero">
        <div className="acu-hero-copy">
          <span className="acu-kicker"><span className="acu-kicker-dot" /> NEXT-GEN CREATIVE WORKSPACE</span>
          <h1>Create Anything<br />with the <span>Power of AI</span></h1>
          <p>Build websites, games, apps and digital experiences — all from one powerful creative universe.</p>
          <div className="acu-hero-actions">
            <button className="acu-primary" onClick={() => onNavigate("Website Studio")}>Start Creating Free <ArrowRight size={18}/></button>
            <button className="acu-ghost" onClick={() => onNavigate("AI Assistant")}><PlayCircle size={21}/> Explore AI Assistant</button>
          </div>
          <div className="acu-hero-proof">
            <span className="acu-proof-icon"><Sparkles size={17}/></span>
            <div><strong>One universe. Endless possibilities.</strong><small>Your creative tools, projects and studios in one place.</small></div>
          </div>
        </div>
        <div className="acu-hero-visual">
          <div className="acu-planet-ring ring-one" />
          <div className="acu-planet-ring ring-two" />
          <img src="/acu-hero-robot.svg" alt="Full-body futuristic AI robot presenting a glowing globe of Earth" />
          <img src="/acu-hero-robot.svg" alt="Futuristic AI robot holding a holographic globe" />
          <div className="acu-float-label label-top"><Sparkles size={15}/> DREAM BIGGER</div>
          <div className="acu-float-label label-bottom"><Zap size={15}/> CREATE WITHOUT LIMITS</div>
        </div>
      </section>

      <section className="acu-benefits" aria-label="Platform capabilities">
        <div><span className="benefit-icon shield"><ShieldCheck size={21}/></span><strong>Creator-first</strong><small>Made for your ideas</small></div>
        <div><span className="benefit-icon code"><Code2 size={21}/></span><strong>No-code friendly</strong><small>Build visually</small></div>
        <div><span className="benefit-icon speed"><Zap size={21}/></span><strong>AI assisted</strong><small>Work smarter</small></div>
        <div><span className="benefit-icon cloud"><Cloud size={21}/></span><strong>Cloud workspace</strong><small>Keep work together</small></div>
        <div><span className="benefit-icon global"><Compass size={21}/></span><strong>One platform</strong><small>Multiple creative paths</small></div>
      </section>

      <section className="acu-section">
        <div className="acu-section-heading">
          <div><span className="acu-section-kicker">YOUR CREATIVE UNIVERSE</span><h2>Explore Our AI Studios</h2><p>Choose a studio and turn your next idea into something real.</p></div>
          <button className="acu-text-link" onClick={() => onNavigate("Website Studio")}>Explore studios <ArrowRight size={17}/></button>
        </div>
        <div className="acu-studio-grid">
          {studios.map((studio) => {
            const Icon = studio.icon;
            return <article className={`acu-studio-card ${studio.tone}`} key={studio.title}>
              <div className="acu-studio-art" aria-hidden="true">
                <div className="art-glow" />
                {studio.art === "browser" && <div className="art-browser"><div className="art-browser-bar"><i/><i/><i/></div><div className="art-browser-screen"><b/><span/><span/><em/></div><div className="art-browser-side"/></div>}
                {studio.art === "game" && <div className="art-gamepad"><Gamepad2 size={100}/><span className="game-spark s1">✦</span><span className="game-spark s2">✧</span></div>}
                {studio.art === "phone" && <div className="art-phone"><div className="phone-notch"/><div className="phone-apps"><i/><i/><i/><i/><i/><i/></div><div className="phone-line"/></div>}
                <div className="acu-art-orbit"/>
              </div>
              <div className="acu-studio-content">
                <span className="acu-studio-tag"><Icon size={13}/>{studio.tag}</span>
                <h3>{studio.title}</h3><p>{studio.text}</p>
                {studio.status && <span className="acu-dev-label">{studio.status}</span>}
                <button onClick={() => onNavigate(studio.title)}>Explore Studio <ArrowRight size={16}/></button>
              </div>
            </article>;
          })}
        </div>
      </section>

      <section className="acu-section acu-tools-section">
        <div className="acu-section-heading">
          <div><span className="acu-section-kicker">POWERFUL CREATIVE TOOLS</span><h2>Everything Starts with an Idea</h2><p>Explore the platform's creative workspaces and tools.</p></div>
          <button className="acu-text-link" onClick={() => onNavigate("AI Assistant")}>Open AI Assistant <ArrowRight size={17}/></button>
        </div>
        <div className="acu-tools-grid">
          {tools.map((tool) => { const Icon = tool.icon; return <button className="acu-tool-card" key={tool.title} onClick={() => onNavigate(tool.title === "Project Library" ? "My Projects" : "AI Assistant")}><span className={`acu-tool-icon ${tool.tone}`}><Icon size={22}/></span><span className="acu-tool-copy"><strong>{tool.title}</strong><small>{tool.sub}</small></span><ArrowRight className="acu-tool-arrow" size={16}/></button>; })}
        </div>
      </section>

      <section className="acu-prompt-panel">
        <div className="acu-prompt-mark"><WandSparkles size={24}/></div>
        <div className="acu-prompt-copy"><span className="acu-section-kicker">YOUR NEXT BIG IDEA STARTS HERE</span><h2>What would you like to create today?</h2><p>Describe your idea and continue in your AI workspace.</p></div>
        <div className="acu-prompt-input"><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="I want to create a modern portfolio website..." /><button className="acu-primary" disabled={!prompt.trim()} onClick={() => onNavigate("AI Assistant")}>Start with AI <ArrowRight size={17}/></button></div>
      </section>

      <section className="acu-bottom-row">
        <div className="acu-community-card"><span className="acu-bottom-icon"><Compass size={22}/></span><div><h3>Built for creators everywhere</h3><p>A unified place to explore, create, manage and grow your digital projects.</p></div><button onClick={() => onNavigate("My Projects")}>View My Projects <ArrowRight size={16}/></button></div>
        <div className="acu-pro-card"><div className="pro-crown"><Crown size={27}/></div><div><span>UNLOCK MORE POSSIBILITIES</span><h3>Explore Creator Plans</h3><p>Discover plan options as the platform grows.</p></div><button onClick={() => onNavigate("Settings")}>Explore Plans <ArrowRight size={16}/></button></div>
      </section>
    </div>
  );
}
