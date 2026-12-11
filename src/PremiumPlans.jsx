import React from "react";
import { Crown, CheckCircle2, LockKeyhole, CalendarDays, ShieldCheck, Wallet, Sparkles } from "lucide-react";

const plans = [
  { code:"free", name:"Free", tag:"Try the creative universe", tone:"", status:"Free entry", audience:"New users", features:["Create an account and explore the workspace","Starter Website Studio access","Small fair-use AI allowance (final quota to be set)","Local project work and basic exports"], limits:"Free access is limited. Heavy generation, premium models and paid hosting are not included." },
  { code:"basic", name:"Basic", tag:"For getting started", tone:"", status:"Paid tier — setup pending", audience:"Occasional creators", features:["More creation credits than Free","Core website creation and editing","Cloud project storage allowance","Standard export and support"], limits:"Monthly and annual prices, credits and storage quota will be published before checkout opens." },
  { code:"creator", name:"Creator", tag:"For consistent creators", tone:"", status:"Paid tier — setup pending", audience:"Active individual creators", features:["Higher monthly AI credit allowance","Expanded Website Studio capabilities","Image and media tools within fair-use limits","Project versions and priority queue"], limits:"Provider-specific AI costs and fair-use limits must be calculated before sale." },
  { code:"pro", name:"Pro", tag:"For power users", tone:"featured", status:"Paid tier — setup pending", audience:"Professional creators", features:["Larger AI credit allowance","Advanced website creation workflows","Eligible Game and App Studio features as released","Priority generation and support"], limits:"Premium features unlock only after verified payment and an active entitlement." },
  { code:"master", name:"Master", tag:"Maximum creator workspace", tone:"", status:"Paid tier — setup pending", audience:"High-volume creators", features:["Highest individual creator credit tier","Advanced export and publishing allowances","Early access to eligible new tools","Higher project and storage limits"], limits:"Usage caps remain enforced server-side to prevent unexpected platform costs." },
  { code:"business", name:"Business", tag:"For teams and agencies", tone:"", status:"Paid tier — setup pending", audience:"Teams and small businesses", features:["Multiple team members (when collaboration ships)","Shared project and workspace controls","Centralised usage and billing records","Business support and publishing allowances"], limits:"Team seats, collaboration and business quotas will be activated only when their backend is ready." }
];

export default function PremiumPlans() {
  const [cycle,setCycle] = React.useState("monthly");
  const [selected,setSelected] = React.useState("pro");
  return <section className="module-page premium-module">
    <div className="module-heading"><div className="module-icon"><Crown size={25}/></div><div><span className="acu-kicker">AI CREATION UNIVERSE / MEMBERSHIP</span><h1>Premium Plans</h1><p>Choose the access level that matches what you want to create.</p></div></div>
    <div className="premium-page-hero"><div><span className="acu-kicker">MEMBERSHIP & BILLING</span><h2>Build more. Grow with the right plan.</h2><p>Free access remains available. Paid plans will be purchasable before public launch, after payment verification, plan limits and customer protections are ready.</p></div><Crown size={76}/></div>
    <div className="premium-billing-toggle" role="group" aria-label="Billing period">
      <button type="button" className={cycle==="monthly"?"selected":""} onClick={()=>setCycle("monthly")}>Monthly</button>
      <button type="button" className={cycle==="yearly"?"selected":""} onClick={()=>setCycle("yearly")}>Yearly</button>
      <span>{cycle==="yearly"?"Annual billing option planned; final price and savings will be shown before purchase.":"Monthly billing option planned; final price will be shown before purchase."}</span>
    </div>
    <div className="premium-plan-grid six-tier">
      {plans.map((plan,index)=><article className={"premium-plan-card "+(plan.tone||"")} key={plan.code}>
        <span className="card-eyebrow">0{index+1} / {plan.audience.toUpperCase()}</span>
        <h3>{plan.name}</h3><p>{plan.tag}</p>
        <span className={"plan-status "+(plan.code==="free"?"live":"")}><CheckCircle2 size={12}/>{plan.status}</span>
        <div className="premium-price">{plan.code==="free"?"₹0":"Price to be finalised"}<small>{plan.code==="free"?"No subscription required":cycle==="monthly"?"Monthly price not published yet":"Annual price not published yet"}</small></div>
        <ul>{plan.features.map(feature=><li key={feature}><CheckCircle2 size={16}/>{feature}</li>)}</ul>
        <div className="plan-limits"><strong>Usage & access</strong>{plan.limits}</div>
        <button type="button" className={plan.code==="free"?"secondary-action":"primary-action"} disabled={plan.code!=="free"} onClick={()=>setSelected(plan.code)}>{plan.code==="free"?"Free entry plan": "Checkout opens after gateway approval"}</button>
      </article>)}
    </div>
    <p className="premium-plan-footnote">Important: paid plan cards are currently a product catalogue, not a live checkout. No payment is collected and no paid entitlement is granted from this screen. Prices, included credits, storage, publishing quotas and eligible studio features must be fixed against actual provider and hosting costs before sales begin.</p>
    <div className="premium-setup-note"><LockKeyhole/><div><strong>Payment security is a launch requirement</strong><p>Paid access will be granted only after server-side verification of the payment gateway webhook. Browser success messages alone will never activate Pro or Master access. Subscription renewal, cancellation, failed payments, refunds, invoices and credit history must also be handled.</p></div></div>
    <div className="premium-billing-steps">
      <article><Wallet size={18}/><strong>1. Merchant account & KYC</strong><p>Owner completes payment provider verification and bank settlement setup in the provider dashboard.</p></article>
      <article><ShieldCheck size={18}/><strong>2. Secure billing backend</strong><p>Orders, signed webhooks, subscription status and credit ledger are verified server-side.</p></article>
      <article><CalendarDays size={18}/><strong>3. Launch-ready plans</strong><p>Publish final INR prices, monthly/yearly terms, limits, cancellation and refund details before public checkout.</p></article>
    </div>
  </section>;
}
