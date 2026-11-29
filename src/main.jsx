
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

:root {
  font-family: 'Inter', sans-serif;
  color: #f1f5f9;
  background: #070914;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  --bg: #070914;
  --surface: #101427;
  --surface-light: #171d34;
  --border: #252d49;
  --purple: #8b5cf6;
  --blue: #38bdf8;
  --text-muted: #9ba6bf;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  min-width: 320px;
  min-height: 100vh;
  background:
    radial-gradient(ellipse at 15% 0%, #38208024, transparent 35%),
    radial-gradient(ellipse at 90% 30%, #07598518, transparent 35%),
    var(--bg);
}

button, textarea, input, select {
  font: inherit;
}

button {
  cursor: pointer;
}

button:focus-visible,
textarea:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 2px solid var(--blue);
  outline-offset: 3px;
}

.app-shell {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 260px;
  min-height: 100vh;
  background: rgba(12, 16, 32, .96);
  border-right: 1px solid var(--border);
  padding: 26px 18px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 48px;
  padding-left: 8px;
}

.brand-icon {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  color: white;
  background: linear-gradient(135deg, #625bff, #b34ff5);
  box-shadow: 0 0 28px #8555ff45;
}

.brand h2 {
  font-size: 15px;
  font-weight: 900;
  letter-spacing: .5px;
}

.brand span {
  color: #b49aff;
  font-size: 11px;
  letter-spacing: 3px;
}

.menu-label {
  font-size: 10px;
  color: #77819b;
  letter-spacing: 2px;
  font-weight: 800;
  padding: 0 12px;
  margin-bottom: 14px;
}

.sidebar nav {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 13px 14px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: #a1a9bd;
  background: transparent;
  text-align: left;
  font-size: 13px;
  transition: .2s;
}

.nav-item:hover {
  color: white;
  background: #191f35;
  border-color: #303958;
  transform: translateX(3px);
}

.nav-item.active {
  background: linear-gradient(100deg, #3930a9, #5542cb);
  color: white;
  border-color: #7567e5;
  box-shadow: 0 5px 24px #5145cd35;
}

.sidebar-bottom {
  margin-top: auto;
}

.upgrade-card {
  padding: 18px;
  border: 1px solid #55418c;
  border-radius: 16px;
  background:
    radial-gradient(circle at 100% 0%, #8055e940, transparent 50%),
    linear-gradient(145deg, #211b43, #17152c);
  margin-bottom: 22px;
  color: #c4b5fd;
}

.upgrade-card h3 {
  font-size: 13px;
  color: white;
  margin: 12px 0 6px;
}

.upgrade-card p {
  font-size: 11px;
  line-height: 1.6;
  color: #a5a0bc;
}

.upgrade-card button {
  margin-top: 14px;
  padding: 10px 13px;
  display: flex;
  gap: 8px;
  align-items: center;
  border: 0;
  border-radius: 9px;
  background: linear-gradient(100deg, #6254ce, #9357e9);
  color: white;
  font-size: 11px;
  transition: .2s;
}

.upgrade-card button:hover {
  filter: brightness(1.2);
  transform: translateY(-2px);
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 14px 5px 0;
  border-top: 1px solid var(--border);
}

.avatar {
  width: 38px;
  height: 38px;
  border: 0;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: linear-gradient(135deg, #536dfe, #a855f7);
  color: white;
  font-size: 12px;
  font-weight: 800;
}

.user-profile strong,
.user-profile span {
  display: block;
}

.user-profile strong {
  font-size: 12px;
}

.user-profile span {
  font-size: 10px;
  color: #858da5;
  margin-top: 4px;
}

.main-area {
  flex: 1;
  min-width: 0;
}

.topbar {
  height: 76px;
  padding: 0 38px;
  border-bottom: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(9, 12, 25, .78);
  backdrop-filter: blur(18px);
  position: sticky;
  top: 0;
  z-index: 20;
}

.breadcrumb {
  color: #9ba5bb;
  font-size: 12px;
}

.breadcrumb span {
  margin: 0 9px;
  color: #555f78;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 18px;
}

.credits {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #c4b5fd;
  background: #211b43;
  border: 1px solid #55418c;
  padding: 9px 13px;
  border-radius: 20px;
  font-size: 11px;
  box-shadow: 0 0 20px #8b5cf618;
}

.avatar.small {
  width: 34px;
  height: 34px;
}

.mobile-brand {
  display: none;
}

.content {
  max-width: 1500px;
  margin: auto;
  padding: 40px 38px;
  animation: pageEnter .45s ease both;
}

@keyframes pageEnter {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.welcome {
  min-height: 225px;
  padding: 38px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 1px solid #51428d;
  border-radius: 22px;
  overflow: hidden;
  position: relative;
  background:
    radial-gradient(circle at 80% 50%, #5541a355, transparent 35%),
    radial-gradient(circle at 20% 100%, #07598525, transparent 40%),
    linear-gradient(120deg, #17172e, #10182d);
  box-shadow: 0 20px 70px #00000030;
}

.welcome::after {
  content: "";
  position: absolute;
  width: 300px;
  height: 300px;
  right: -130px;
  top: -160px;
  border: 1px solid #a78bfa30;
  border-radius: 50%;
  box-shadow: 0 0 0 30px #a78bfa08, 0 0 0 65px #a78bfa06;
  pointer-events: none;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #b7a9ff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 2px;
}

.welcome h1 {
  font-size: clamp(25px, 4vw, 42px);
  line-height: 1.2;
  margin: 17px 0 12px;
  font-weight: 900;
  letter-spacing: -1.3px;
}

.welcome h1 span {
  color: #a78bfa;
  background: linear-gradient(90deg, #a78bfa, #60c8ff);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.welcome p {
  color: #a5aec3;
  font-size: 13px;
  line-height: 1.7;
}

.welcome-art {
  width: 130px;
  height: 130px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  color: #c4b5fd;
  border: 1px solid #a78bfa55;
  border-radius: 35px;
  background: linear-gradient(135deg, #6755d855, #a855f733);
  box-shadow: 0 0 60px #8b5cf625;
  transform: rotate(-8deg);
}

.prompt-box {
  margin-top: 30px;
  padding: 25px;
  border-radius: 17px;
  border: 1px solid #45406c;
  background:
    radial-gradient(circle at 100% 0%, #5141a51a, transparent 45%),
    #111629;
  box-shadow: 0 12px 40px #00000022;
}

.prompt-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #d9d1ff;
  font-size: 14px;
  font-weight: 700;
}

.prompt-box textarea {
  width: 100%;
  min-height: 110px;
  margin: 18px 0;
  padding: 16px;
  resize: vertical;
  border: 1px solid #303951;
  border-radius: 11px;
  outline: none;
  background: #0b1020;
  color: white;
  font-size: 13px;
  line-height: 1.7;
  transition: .2s;
}

.prompt-box textarea:focus {
  border-color: #8172ee;
  box-shadow: 0 0 0 3px #8172ee1c;
}

.prompt-box textarea::placeholder {
  color: #69738a;
}

.prompt-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.prompt-footer span {
  font-size: 11px;
  color: #828ca4;
}

.prompt-footer button,
.workspace-placeholder button {
  display: flex;
  align-items: center;
  gap: 9px;
  border: 0;
  padding: 13px 19px;
  border-radius: 10px;
  color: white;
  font-weight: 700;
  font-size: 11px;
  background: linear-gradient(100deg, #6255d9, #8b5cf6);
  box-shadow: 0 7px 22px #7555e638;
  transition: .2s;
}

.prompt-footer button:hover,
.workspace-placeholder button:hover {
  transform: translateY(-2px);
  filter: brightness(1.15);
}

.prompt-footer button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.section-heading {
  margin: 40px 0 19px;
}

.section-heading h2,
.panel h2 {
  font-size: 18px;
  font-weight: 800;
}

.section-heading p {
  font-size: 11px;
  color: #858fa8;
  margin-top: 6px;
}

.studio-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 19px;
}

.studio-card {
  padding: 24px;
  border: 1px solid #292f47;
  border-radius: 17px;
  background: linear-gradient(145deg, #141a30, #101427);
  transition: .25s;
  position: relative;
  overflow: hidden;
}

.studio-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 2px;
  background: linear-gradient(90deg, transparent, #8b5cf6, #38bdf8, transparent);
  opacity: 0;
  transition: .25s;
}

.studio-card:hover {
  transform: translateY(-5px);
  border-color: #7565dc;
  box-shadow: 0 16px 35px #00000035;
}

.studio-card:hover::before {
  opacity: 1;
}

.studio-icon {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  margin-bottom: 20px;
}

.studio-icon.blue {
  background: #183a63;
  color: #60a5fa;
  box-shadow: 0 0 22px #3b82f625;
}

.studio-icon.purple {
  background: #35235d;
  color: #c084fc;
  box-shadow: 0 0 22px #a855f725;
}

.studio-icon.green {
  background: #143d37;
  color: #4ade80;
  box-shadow: 0 0 22px #4ade8020;
}

.studio-card h3 {
  font-size: 15px;
  margin-bottom: 10px;
}

.studio-card p {
  min-height: 42px;
  color: #929cb3;
  font-size: 11px;
  line-height: 1.8;
}

.studio-card button {
  margin-top: 20px;
  border: 0;
  color: #b7a8ff;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 800;
  transition: .2s;
}

.studio-card button:hover {
  color: #fff;
  gap: 13px;
}

.bottom-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 19px;
  margin-top: 27px;
}

.panel {
  border: 1px solid #292f47;
  border-radius: 17px;
  padding: 23px;
  background: #111629;
}

.panel-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.panel-heading button {
  color: #b5a4ff;
  background: none;
  border: 0;
  font-size: 11px;
}

.empty-state {
  min-height: 165px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 11px;
  color: #69758f;
}

.empty-state strong {
  font-size: 13px;
  color: #c4cce0;
}

.empty-state span {
  font-size: 11px;
}

.quick-panel h2 {
  margin-bottom: 15px;
}

.quick-panel button {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 3px;
  color: #c8d0e1;
  background: transparent;
  border: 0;
  border-bottom: 1px solid #252d42;
  text-align: left;
  font-size: 12px;
  transition: .2s;
}

.quick-panel button:hover {
  color: #bba8ff;
  padding-left: 7px;
}

.quick-panel button svg:last-child {
  margin-left: auto;
  width: 16px;
}

.workspace-page {
  min-height: 65vh;
}

.workspace-page h1 {
  margin-top: 22px;
  font-size: 32px;
}

.workspace-description {
  margin-top: 10px;
  color: #99a4bb;
  font-size: 13px;
}

.workspace-placeholder {
  min-height: 350px;
  margin-top: 30px;
  border: 1px dashed #62558e;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 17px;
  background:
    radial-gradient(circle at 50% 0%, #5541a522, transparent 60%),
    #111629;
  color: #a78bfa;
  text-align: center;
  padding: 25px;
}

.workspace-placeholder h2 {
  color: white;
  font-size: 20px;
}

.workspace-placeholder p {
  max-width: 420px;
  color: #909bb3;
  font-size: 12px;
  line-height: 1.8;
}

footer {
  margin-top: 45px;
  text-align: center;
  color: #67728a;
  font-size: 10px;
  padding-bottom: 12px;
}

@media (max-width: 1000px) {
  .sidebar {
    width: 220px;
  }

  .studio-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .content {
    padding: 30px 24px;
  }
}

@media (max-width: 700px) {
  .sidebar {
    display: none;
  }

  .topbar {
    height: 65px;
    padding: 0 16px;
  }

  .mobile-brand {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #d8d0ff;
    font-size: 11px;
    font-weight: 800;
  }

  .breadcrumb {
    display: none;
  }

  .credits {
    padding: 8px;
    font-size: 9px;
  }

  .top-actions {
    gap: 8px;
  }

  .content {
    padding: 22px 15px;
  }

  .welcome {
    min-height: 185px;
    padding: 22px;
    border-radius: 17px;
  }

  .welcome-art {
    width: 65px;
    height: 65px;
    border-radius: 20px;
  }

  .welcome-art svg {
    width: 40px;
  }

  .welcome p {
    font-size: 11px;
    line-height: 1.7;
  }

  .prompt-box {
    padding: 17px;
  }

  .prompt-footer {
    align-items: flex-start;
    flex-direction: column;
  }

  .prompt-footer button {
    width: 100%;
    justify-content: center;
  }

  .studio-grid {
    grid-template-columns: 1fr;
  }

  .bottom-grid {
    grid-template-columns: 1fr;
  }

  .studio-card {
    padding: 20px;
  }

  .panel {
    padding: 18px;
  }
}

@media (max-width: 380px) {
  .welcome-art {
    display: none;
  }

  .welcome h1 {
    font-size: 26px;
  }

  .top-actions {
    gap: 5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
}
