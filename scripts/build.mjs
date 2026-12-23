import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  calculateAutomation,
  calculateAiVoice,
  calculateCloudHosting,
  fmtUsd
} from "../src/calculators-engine.mjs";
import { SCENARIOS } from "../src/scenarios.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "site-output");
const SITE_URL = "https://billmystack.com";

const pricing = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pricing-2026.json"), "utf8"));
const affiliates = JSON.parse(fs.readFileSync(path.join(ROOT, "data/affiliates.json"), "utf8"));

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeOut(relPath, content) {
  const full = path.join(OUT, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, content, "utf8");
}

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function runCalc(type, params) {
  if (type === "automation") return calculateAutomation(pricing, params);
  if (type === "ai_voice_agents") return calculateAiVoice(pricing, params);
  return calculateCloudHosting(pricing, params);
}

function renderSsrVendorRows(calcOut) {
  const maxCost = Math.max(...calcOut.results.map(r => r.monthlyCost), 1);
  return calcOut.results.map(r => {
    const aff = affiliates.vendors[r.id] || { url: r.sourceUrl, cta: "View Pricing", isAffiliate: false };
    const pct = Math.max(4, Math.round((r.monthlyCost / maxCost) * 100));
    const badges = [];
    if (r.isCheapest) badges.push('<span class="badge badge-cheapest">Cheapest Option</span>');
    if (r.isBestValue) badges.push('<span class="badge badge-best">Best Value</span>');
    if (r.isAnchor) badges.push('<span class="badge badge-anchor">Price Anchor</span>');
    const rel = aff.isAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer";
    const cls = "vendor-row" + (r.isCheapest ? " is-cheapest" : "") + (r.isBestValue ? " is-best" : "") + (r.isAnchor ? " is-anchor" : "");
    return `
      <div class="${cls}">
        <div class="vendor-top">
          <div class="vendor-name-wrap">
            <span class="vendor-name">${esc(r.name)}</span>
            ${badges.join("")}
          </div>
          <div class="vendor-price-wrap">
            <span class="vendor-price">${fmtUsd(r.monthlyCost)}</span>
            <span class="vendor-unit">/mo</span>
          </div>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <div class="vendor-bottom">
          <div class="vendor-math"><strong>Why it costs this:</strong> ${esc(r.breakdown)}</div>
          <a class="cta-link" href="${esc(aff.url)}" target="_blank" rel="${rel}">${esc(aff.cta)} →</a>
        </div>
      </div>`;
  }).join("");
}

function renderCalculatorWidget(type, defaults, options = {}) {
  const calcOut = runCalc(type, defaults);
  const titleMap = {
    automation: ["Workflow Automation Calculator", "Make.com vs Zapier vs n8n Cloud vs n8n Self-Hosted VPS"],
    ai_voice_agents: ["AI Voice & Agent Cost Calculator", "Retell AI vs Vapi vs ElevenLabs vs Botpress"],
    cloud_hosting: ["Cloud & PaaS Hosting Calculator", "Railway vs DigitalOcean vs Cloudways vs Render"]
  };
  const [title, sub] = titleMap[type];
  const showBillingToggle = type !== "cloud_hosting";

  let controlsHtml = "";
  if (type === "automation") {
    controlsHtml = `
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-tasks">Monthly Tasks / Actions</label>
          <input id="${type}-tasks" class="num-input" type="number" min="100" max="500000" step="500" value="${calcOut.params.tasks}" data-bind="tasks" aria-label="Monthly tasks">
        </div>
        <input type="range" min="500" max="250000" step="500" value="${Math.min(250000, calcOut.params.tasks)}" data-bind="tasks" aria-label="Monthly tasks slider">
        <span class="control-hint">Equivalent to Zapier billable action tasks per month.</span>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-steps">Avg. Action Steps / Workflow</label>
          <input id="${type}-steps" class="num-input" type="number" min="1" max="25" step="1" value="${calcOut.params.steps}" data-bind="steps" aria-label="Average steps per workflow">
        </div>
        <input type="range" min="1" max="20" step="1" value="${calcOut.params.steps}" data-bind="steps" aria-label="Average steps slider">
        <span class="control-hint">More steps favour n8n (1 execution = full workflow regardless of steps).</span>
      </div>`;
  } else if (type === "ai_voice_agents") {
    controlsHtml = `
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-mins">Voice Minutes / Month</label>
          <input id="${type}-mins" class="num-input" type="number" min="50" max="50000" step="50" value="${calcOut.params.minutes}" data-bind="minutes" aria-label="Voice minutes per month">
        </div>
        <input type="range" min="100" max="20000" step="100" value="${Math.min(20000, calcOut.params.minutes)}" data-bind="minutes" aria-label="Voice minutes slider">
        <span class="control-hint">Total inbound + outbound AI voice agent minutes per month.</span>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-avg">Avg. Call / Session Length (min)</label>
          <input id="${type}-avg" class="num-input" type="number" min="1" max="30" step="1" value="${calcOut.params.avgCallMin}" data-bind="avgCallMin" aria-label="Average call length">
        </div>
        <input type="range" min="1" max="15" step="1" value="${calcOut.params.avgCallMin}" data-bind="avgCallMin" aria-label="Average call length slider">
        <span class="control-hint">Used to convert minutes into Botpress per-conversation billing.</span>
      </div>
      <div class="control-group">
        <div class="control-header"><label>Voice + LLM Tier</label></div>
        <div class="seg-group" role="group" aria-label="Voice and LLM tier">
          <button type="button" class="seg-btn ${calcOut.params.quality === "budget" ? "active" : ""}" data-quality="budget">Fast / Budget</button>
          <button type="button" class="seg-btn ${calcOut.params.quality === "balanced" ? "active" : ""}" data-quality="balanced">Balanced</button>
          <button type="button" class="seg-btn ${calcOut.params.quality === "premium" ? "active" : ""}" data-quality="premium">Flagship</button>
        </div>
        <span class="control-hint">Switches LLM &amp; voice rates across Retell, Vapi, and ElevenLabs.</span>
      </div>`;
  } else {
    controlsHtml = `
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-ram">RAM Required (GB)</label>
          <input id="${type}-ram" class="num-input" type="number" min="0.5" max="32" step="0.5" value="${calcOut.params.ramGb}" data-bind="ramGb" aria-label="RAM in GB">
        </div>
        <input type="range" min="1" max="16" step="1" value="${Math.min(16, calcOut.params.ramGb)}" data-bind="ramGb" aria-label="RAM slider">
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-cpu">vCPU Cores</label>
          <input id="${type}-cpu" class="num-input" type="number" min="0.5" max="16" step="0.5" value="${calcOut.params.vcpu}" data-bind="vcpu" aria-label="vCPU cores">
        </div>
        <input type="range" min="1" max="8" step="1" value="${Math.min(8, calcOut.params.vcpu)}" data-bind="vcpu" aria-label="vCPU slider">
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-egress">Monthly Bandwidth / Egress (GB)</label>
          <input id="${type}-egress" class="num-input" type="number" min="5" max="5000" step="25" value="${calcOut.params.egressGb}" data-bind="egressGb" aria-label="Monthly bandwidth in GB">
        </div>
        <input type="range" min="25" max="2000" step="25" value="${Math.min(2000, calcOut.params.egressGb)}" data-bind="egressGb" aria-label="Monthly bandwidth slider">
        <span class="control-hint">Render charges $0.15/GB overage vs Railway $0.05/GB vs DO $0.01/GB.</span>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${type}-act">Active Utilization (%)</label>
          <input id="${type}-act" class="num-input" type="number" min="10" max="100" step="5" value="${calcOut.params.activePct}" data-bind="activePct" aria-label="Active utilization percentage">
        </div>
        <input type="range" min="10" max="100" step="5" value="${calcOut.params.activePct}" data-bind="activePct" aria-label="Active utilization slider">
        <span class="control-hint">Only Railway discounts idle time; VMs &amp; Render bill 100% flat.</span>
      </div>`;
  }

  return `
  <section class="calc-card" data-calc-type="${type}" data-defaults='${esc(JSON.stringify(defaults))}'>
    <div class="calc-top">
      <div class="calc-title-wrap">
        <h2>${esc(title)}</h2>
        <p>${esc(sub)} · Verified ${pricing.verifiedDate}</p>
      </div>
      <div class="calc-actions">
        ${showBillingToggle ? `
        <div class="billing-toggle" role="group" aria-label="Billing cycle">
          <button type="button" class="billing-opt ${calcOut.params.billing === "annual" ? "active" : ""}" data-billing="annual">Annual</button>
          <button type="button" class="billing-opt ${calcOut.params.billing === "monthly" ? "active" : ""}" data-billing="monthly">Monthly</button>
        </div>` : ""}
        ${options.hideShare ? "" : '<button type="button" class="btn-secondary" data-share-btn>Copy Shareable Link</button>'}
      </div>
    </div>
    <div class="calc-body">
      <div class="calc-controls">
        ${controlsHtml}
        <div class="derived-box" data-derived>Live math updates as you slide.</div>
      </div>
      <div class="calc-results">
        <div class="savings-banner" data-savings-banner>${esc(calcOut.headlineSavings)}</div>
        <div class="vendor-list" data-vendor-list>
          ${renderSsrVendorRows(calcOut)}
        </div>
        <div class="disclosure-inline">
          <strong>Affiliate &amp; Editorial Disclosure:</strong> Prices are verified live from official vendor pages (${pricing.verifiedDate}) and ranked strictly lowest-to-highest cost. Some outbound links may earn us a referral commission at zero extra cost to you. <a href="/disclosure/">Read full disclosure</a>.
        </div>
      </div>
    </div>
  </section>`;
}

function layout({ title, desc, canonicalPath, activeNav, jsonLd = [], bodyHtml }) {
  const canonical = SITE_URL + canonicalPath;
  const ldScripts = jsonLd.map(obj => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`).join("\n  ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${esc(canonical)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${esc(canonical)}">
  <meta name="twitter:card" content="summary">
  <link rel="stylesheet" href="/assets/styles.css">
  ${ldScripts}
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <span class="brand-mark">B$</span>
        <span>BillMyStack</span>
      </a>
      <nav class="nav-links" aria-label="Main navigation">
        <a href="/calculators/automation/" class="${activeNav === "automation" ? "active" : ""}">Automation</a>
        <a href="/calculators/ai-voice-agents/" class="${activeNav === "ai_voice_agents" ? "active" : ""}">AI Voice</a>
        <a href="/calculators/cloud-hosting/" class="${activeNav === "cloud_hosting" ? "active" : ""}">Cloud &amp; PaaS</a>
        <a href="/embed/" class="${activeNav === "embed" ? "active" : ""}">Embed</a>
        <a href="/methodology/" class="${activeNav === "methodology" ? "active" : ""}">Methodology</a>
        <button id="theme-toggle" class="theme-btn" type="button">Dark Mode</button>
      </nav>
    </div>
  </header>

  <main class="container">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <strong>BillMyStack</strong> — Live-verified 2026 AI, automation &amp; cloud pricing calculators. Zero cookies. Zero trackers. Zero PII.
      </div>
      <div class="footer-links">
        <a href="/data/pricing-2026.json">JSON API</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="/embed/">Embed Widget</a>
        <a href="/methodology/">Methodology</a>
        <a href="/disclosure/">Disclosure &amp; Privacy</a>
        <a href="https://github.com/StickiReel/open-saas-pricing-data" target="_blank" rel="noopener noreferrer">Open Pricing Repo</a>
      </div>
    </div>
  </footer>
  <script type="module" src="/assets/client.js"></script>
</body>
</html>`;
}

// Clean output directory
fs.rmSync(OUT, { recursive: true, force: true });
ensureDir(OUT);

// Copy static assets & JSON data
writeOut("assets/styles.css", fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8"));
writeOut("assets/client.js", fs.readFileSync(path.join(ROOT, "src/client.js"), "utf8"));
writeOut("assets/calculators-engine.mjs", fs.readFileSync(path.join(ROOT, "src/calculators-engine.mjs"), "utf8"));
writeOut("data/pricing-2026.json", JSON.stringify(pricing, null, 2));
writeOut("data/affiliates.json", JSON.stringify(affiliates, null, 2));

const allUrls = [];

// 1. HOMEPAGE (/)
{
  const autoScenarios = SCENARIOS.filter(s => s.calculator === "automation");
  const voiceScenarios = SCENARIOS.filter(s => s.calculator === "ai_voice_agents");
  const cloudScenarios = SCENARIOS.filter(s => s.calculator === "cloud_hosting");

  const homeHtml = layout({
    title: "BillMyStack — Live 2026 AI, Automation & Cloud Pricing Calculators",
    desc: "Compare real monthly costs for Make vs Zapier vs n8n, Retell AI vs Vapi vs ElevenLabs, and Railway vs DigitalOcean vs Cloudways vs Render. Verified Dec 2026.",
    canonicalPath: "/",
    activeNav: "home",
    jsonLd: [{
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": "BillMyStack",
      "url": SITE_URL,
      "description": "Free interactive AI, automation, and cloud pricing calculators with live-verified Dec 2026 vendor tiers."
    }],
    bodyHtml: `
      <section class="hero">
        <div class="trust-pill"><span class="trust-dot"></span> Verified Live · 23 Dec 2026 · Zero Cookies &amp; Zero Sign-Up</div>
        <h1>Know what your AI, automation &amp; cloud stack actually costs.</h1>
        <p class="hero-sub">SaaS vendors hide real bills behind credits, tasks, per-minute pass-throughs, and bandwidth overages. Punch in your numbers below for exact side-by-side Dec 2026 math.</p>
        <div class="tab-bar" role="tablist" aria-label="Calculator switcher">
          <button type="button" class="tab-btn active" role="tab" aria-selected="true" data-home-tab="automation">1. Automation (Make / Zapier / n8n)</button>
          <button type="button" class="tab-btn" role="tab" aria-selected="false" data-home-tab="ai_voice_agents">2. AI Voice (Retell / Vapi / ElevenLabs)</button>
          <button type="button" class="tab-btn" role="tab" aria-selected="false" data-home-tab="cloud_hosting">3. Cloud &amp; PaaS (Railway / DO / Render)</button>
        </div>
      </section>

      <div data-home-panel="automation">
        ${renderCalculatorWidget("automation", { tasks: 50000, steps: 5, billing: "annual" })}
      </div>
      <div data-home-panel="ai_voice_agents" style="display:none">
        ${renderCalculatorWidget("ai_voice_agents", { minutes: 2000, avgCallMin: 4, quality: "balanced", billing: "annual" })}
      </div>
      <div data-home-panel="cloud_hosting" style="display:none">
        ${renderCalculatorWidget("cloud_hosting", { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 80, billing: "monthly" })}
      </div>

      <section class="section">
        <h2>24 Verified 2026 Cost Scenarios</h2>
        <p class="section-sub">Pre-calculated benchmarks for real workloads — each with exact tier math, FAQs, and a live interactive calculator.</p>
        <div class="grid-3">
          <div class="card">
            <h3>Automation Scenarios</h3>
            <p>Make credits vs Zapier tasks vs n8n Cloud &amp; self-hosted VPS.</p>
            <ul class="scenario-list">
              ${autoScenarios.map(s => `<li><a href="/compare/${s.slug}/">${esc(s.h1)}</a></li>`).join("")}
            </ul>
          </div>
          <div class="card">
            <h3>AI Voice &amp; Agent Scenarios</h3>
            <p>Retell AI vs Vapi unbundled stack vs ElevenLabs &amp; Botpress.</p>
            <ul class="scenario-list">
              ${voiceScenarios.map(s => `<li><a href="/compare/${s.slug}/">${esc(s.h1)}</a></li>`).join("")}
            </ul>
          </div>
          <div class="card">
            <h3>Cloud &amp; PaaS Scenarios</h3>
            <p>Railway vs DigitalOcean vs Cloudways vs Render's 2026 bandwidth rules.</p>
            <ul class="scenario-list">
              ${cloudScenarios.map(s => `<li><a href="/compare/${s.slug}/">${esc(s.h1)}</a></li>`).join("")}
            </ul>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="grid-2">
          <div class="card">
            <h3>Embed a Live Calculator on Your Blog or Docs</h3>
            <p>Drop our zero-cookie, auto-updated pricing calculator into any comparison post or agency proposal with one iframe line.</p>
            <a class="cta-link" href="/embed/">Get Free Embed Code →</a>
          </div>
          <div class="card">
            <h3>Open-Source 2026 Pricing JSON Dataset</h3>
            <p>Every number on BillMyStack comes from a single machine-readable JSON file verified weekly against official vendor pricing pages.</p>
            <a class="cta-link" href="/data/pricing-2026.json">Inspect pricing-2026.json →</a>
          </div>
        </div>
      </section>
    `
  });
  writeOut("index.html", homeHtml);
  allUrls.push("/");
}

// 2. THREE DEDICATED FLAGSHIP CALCULATOR PAGES
const calcPages = [
  {
    type: "automation",
    path: "/calculators/automation/",
    title: "Make vs Zapier vs n8n Pricing Calculator (Verified Dec 2026)",
    desc: "Interactive 2026 automation pricing calculator comparing Make.com credits, Zapier tasks, n8n Cloud executions, and self-hosted n8n on Hostinger KVM VPS.",
    h1: "Workflow Automation Pricing Calculator",
    sub: "Compare Make.com credits, Zapier tasks, n8n Cloud executions, and self-hosted Docker VPS side by side with exact Dec 2026 tiers.",
    defaults: { tasks: 50000, steps: 5, billing: "annual" }
  },
  {
    type: "ai_voice_agents",
    path: "/calculators/ai-voice-agents/",
    title: "AI Voice Agent Pricing Calculator: Retell vs Vapi vs ElevenLabs (2026)",
    desc: "Calculate real per-minute AI voice agent bills across Retell AI, Vapi (including STT/TTS/LLM/Twilio), ElevenLabs credits, and Botpress conversations.",
    h1: "AI Voice & Agent Pricing Calculator",
    sub: "Uncover true all-in monthly voice agent costs — including Vapi's separate STT, TTS, LLM, and telephony pass-through fees.",
    defaults: { minutes: 2000, avgCallMin: 4, quality: "balanced", billing: "annual" }
  },
  {
    type: "cloud_hosting",
    path: "/calculators/cloud-hosting/",
    title: "Cloud & PaaS Hosting Calculator: Railway vs DigitalOcean vs Render (2026)",
    desc: "Compare Railway per-second usage, DigitalOcean Droplets, Cloudways Managed, and Render's Aug 2026 workspace & $0.15/GB bandwidth overage pricing.",
    h1: "Cloud & PaaS Hosting Pricing Calculator",
    sub: "Model RAM, vCPU, active utilization, and monthly egress across Railway, DigitalOcean, Cloudways Managed, and Render.",
    defaults: { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 80, billing: "monthly" }
  }
];

for (const cp of calcPages) {
  const catVendors = Object.values(pricing.categories[cp.type].vendors);
  const related = SCENARIOS.filter(s => s.calculator === cp.type);
  const html = layout({
    title: cp.title,
    desc: cp.desc,
    canonicalPath: cp.path,
    activeNav: cp.type,
    jsonLd: [{
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "name": `BillMyStack ${cp.h1}`,
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
      "url": SITE_URL + cp.path
    }],
    bodyHtml: `
      <section class="hero">
        <div class="trust-pill"><span class="trust-dot"></span> Verified ${pricing.verifiedDate} · 100% Client-Side</div>
        <h1>${esc(cp.h1)}</h1>
        <p class="hero-sub">${esc(cp.sub)}</p>
      </section>

      ${renderCalculatorWidget(cp.type, cp.defaults)}

      <section class="section">
        <h2>Official Vendor Billing Rules Verified (${pricing.verifiedDate})</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Provider</th><th>Billing Unit</th><th>Verified 2026 Pricing Rule</th><th>Official Source</th></tr>
            </thead>
            <tbody>
              ${catVendors.map(v => `
                <tr>
                  <td><strong>${esc(v.name)}</strong></td>
                  <td class="mono">${esc(v.unit)}</td>
                  <td>${esc(v.billingNote)}</td>
                  <td><a href="${esc(v.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official Page ↗</a></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="section">
        <h2>Popular ${esc(cp.h1)} Scenarios</h2>
        <div class="grid-2">
          ${related.map(s => `
            <div class="card">
              <h3><a href="/compare/${s.slug}/">${esc(s.h1)}</a></h3>
              <p>${esc(s.lead)}</p>
            </div>`).join("")}
        </div>
      </section>
    `
  });
  writeOut(path.join(cp.path.slice(1), "index.html"), html);
  allUrls.push(cp.path);
}

// 3. 24 PRE-RENDERED LONG-TAIL SEO SCENARIO PAGES (/compare/<slug>/index.html)
for (const sc of SCENARIOS) {
  const calcOut = runCalc(sc.calculator, sc.params);
  const siblings = SCENARIOS.filter(s => s.calculator === sc.calculator && s.slug !== sc.slug).slice(0, 4);
  const canonicalPath = `/compare/${sc.slug}/`;
  const parentCalcPath = sc.calculator === "automation"
    ? "/calculators/automation/"
    : sc.calculator === "ai_voice_agents"
      ? "/calculators/ai-voice-agents/"
      : "/calculators/cloud-hosting/";

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "name": sc.h1,
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
      "url": SITE_URL + canonicalPath
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": sc.faqs.map(f => ({
        "@type": "Question",
        "name": f.q,
        "acceptedAnswer": { "@type": "Answer", "text": f.a }
      }))
    }
  ];

  const html = layout({
    title: `${sc.title} | BillMyStack`,
    desc: sc.metaDesc,
    canonicalPath,
    activeNav: sc.calculator,
    jsonLd,
    bodyHtml: `
      <section class="hero">
        <div class="trust-pill"><span class="trust-dot"></span> Verified ${pricing.verifiedDate} · <a href="${parentCalcPath}" style="color:inherit;text-decoration:underline;">Full Calculator</a></div>
        <h1>${esc(sc.h1)}</h1>
      </section>

      <div class="answer-box">
        <h2>Quick Answer (Verified Dec 2026)</h2>
        <p>${esc(sc.lead)}</p>
      </div>

      <section class="section" style="padding-top:4px;">
        <h2>Exact Side-by-Side Cost Table</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Provider</th><th>Matched Tier</th><th>Monthly Cost</th><th>Annualized</th><th>Math Breakdown</th></tr>
            </thead>
            <tbody>
              ${calcOut.results.map(r => `
                <tr>
                  <td><strong>${esc(r.name)}</strong>${r.isCheapest ? ' <span class="badge badge-cheapest">Cheapest</span>' : ""}${r.isBestValue ? ' <span class="badge badge-best">Best Value</span>' : ""}</td>
                  <td>${esc(r.tierName)}</td>
                  <td class="mono">${fmtUsd(r.monthlyCost)}/mo</td>
                  <td class="mono">${fmtUsd(r.monthlyCost * 12)}/yr</td>
                  <td>${esc(r.breakdown)}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="section" style="padding-top:0;">
        <h2>Adjust This Scenario Live</h2>
        ${renderCalculatorWidget(sc.calculator, sc.params)}
      </section>

      <section class="section">
        <h2>Frequently Asked Questions</h2>
        <div class="faq-list">
          ${sc.faqs.map(f => `
            <div class="faq-item">
              <h3>${esc(f.q)}</h3>
              <p>${esc(f.a)}</p>
            </div>`).join("")}
        </div>
      </section>

      <section class="section">
        <h2>Related 2026 Comparisons</h2>
        <div class="grid-2">
          ${siblings.map(s => `
            <div class="card">
              <h3><a href="/compare/${s.slug}/">${esc(s.h1)}</a></h3>
              <p>${esc(s.lead)}</p>
            </div>`).join("")}
        </div>
      </section>
    `
  });
  writeOut(`compare/${sc.slug}/index.html`, html);
  allUrls.push(canonicalPath);
}

// 4. EMBED GENERATOR (/embed/index.html) + STANDALONE WIDGET (/embed/widget.html)
{
  const embedHtml = layout({
    title: "Embed a Free Live SaaS Pricing Calculator | BillMyStack",
    desc: "Copy and paste a zero-cookie, auto-updated Make vs Zapier, AI Voice, or Cloud Hosting pricing calculator into your blog, docs, or agency site.",
    canonicalPath: "/embed/",
    activeNav: "embed",
    bodyHtml: `
      <section class="hero">
        <div class="trust-pill"><span class="trust-dot"></span> Free Embed · Auto-Updated Weekly</div>
        <h1>Embed a Live Pricing Calculator</h1>
        <p class="hero-sub">Give your readers an interactive, verified 2026 pricing calculator instead of a stale screenshot. Zero cookies, responsive layout, auto-synced with our weekly pricing JSON.</p>
      </section>

      <section class="card" style="margin-bottom:24px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
          <div>
            <label for="embed-calc-select" style="font-weight:700;margin-right:10px;">Choose Calculator:</label>
            <select id="embed-calc-select" style="padding:7px 12px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-weight:600;">
              <option value="automation">Automation (Make vs Zapier vs n8n)</option>
              <option value="ai_voice_agents">AI Voice (Retell vs Vapi vs ElevenLabs)</option>
              <option value="cloud_hosting">Cloud &amp; PaaS (Railway vs DO vs Cloudways vs Render)</option>
            </select>
          </div>
          <button id="embed-copy-btn" type="button" class="cta-link" style="border:0;cursor:pointer;">Copy Embed Code</button>
        </div>
        <pre id="embed-snippet-code" class="code-block"></pre>
      </section>

      <section class="section" style="padding-top:0;">
        <h2>Live Widget Preview</h2>
        <iframe id="embed-preview-frame" src="/embed/widget.html?calc=automation" title="BillMyStack Embed Preview" style="width:100%;height:640px;border:1px solid var(--border);border-radius:12px;background:var(--surface);"></iframe>
      </section>
    `
  });
  writeOut("embed/index.html", embedHtml);
  allUrls.push("/embed/");

  const widgetHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>BillMyStack Embeddable Calculator</title>
  <meta name="description" content="Embeddable live 2026 SaaS pricing calculator powered by BillMyStack.">
  <meta name="robots" content="noindex">
  <link rel="stylesheet" href="/assets/styles.css">
</head>
<body class="embed-mode">
  <div id="embed-widget-mount">
    <div data-embed-panel="automation">
      ${renderCalculatorWidget("automation", { tasks: 50000, steps: 5, billing: "annual" }, { hideShare: true })}
    </div>
    <div data-embed-panel="ai_voice_agents" style="display:none">
      ${renderCalculatorWidget("ai_voice_agents", { minutes: 2000, avgCallMin: 4, quality: "balanced", billing: "annual" }, { hideShare: true })}
    </div>
    <div data-embed-panel="cloud_hosting" style="display:none">
      ${renderCalculatorWidget("cloud_hosting", { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 80, billing: "monthly" }, { hideShare: true })}
    </div>
  </div>
  <div class="powered-bar">
    <span>Prices verified ${pricing.verifiedDate}</span>
    <span>Powered by <a href="https://billmystack.com/" target="_blank" rel="noopener">BillMyStack</a></span>
  </div>
  <script type="module" src="/assets/client.js"></script>
</body>
</html>`;
  writeOut("embed/widget.html", widgetHtml);
}

// 5. METHODOLOGY (/methodology/index.html)
{
  const allVendorRows = Object.values(pricing.categories).flatMap(cat =>
    Object.values(cat.vendors).map(v => ({ cat: cat.title, ...v }))
  );
  const methodHtml = layout({
    title: "Pricing Methodology & Live Changelog | BillMyStack",
    desc: "How BillMyStack verifies SaaS, AI voice, and cloud pricing weekly from official vendor pages, plus our Dec 2026 changelog.",
    canonicalPath: "/methodology/",
    activeNav: "methodology",
    bodyHtml: `
      <section class="hero">
        <div class="trust-pill"><span class="trust-dot"></span> Last Verified: ${pricing.verifiedDate}</div>
        <h1>Methodology &amp; Pricing Changelog</h1>
        <p class="hero-sub">Every calculation on BillMyStack is driven by a single open JSON dataset (<a href="/data/pricing-2026.json">pricing-2026.json</a>) audited against official vendor pricing pages. No guesswork, no pay-to-play ranking.</p>
      </section>

      <section class="grid-3" style="margin-bottom:28px;">
        <div class="card">
          <h3>1. Equal-Workload Normalization</h3>
          <p>Vendors invent incompatible units (credits vs tasks vs executions, characters vs minutes). We normalize every calculator around your actual workload so comparisons are apples-to-apples.</p>
        </div>
        <div class="card">
          <h3>2. Pass-Throughs Included</h3>
          <p>When a platform bills orchestration separately from STT, TTS, LLM, or bandwidth overages (like Vapi or Render), we model the real all-in invoice you actually pay.</p>
        </div>
        <div class="card">
          <h3>3. Strict Cost-First Ranking</h3>
          <p>Results always sort strictly from lowest monthly cost to highest. Affiliate status never changes rank order or math.</p>
        </div>
      </section>

      <section class="section" style="padding-top:0;">
        <h2>All 12 Verified Vendor Sources</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Category</th><th>Vendor</th><th>Unit</th><th>Official Source</th></tr></thead>
            <tbody>
              ${allVendorRows.map(v => `
                <tr>
                  <td>${esc(v.cat)}</td>
                  <td><strong>${esc(v.name)}</strong></td>
                  <td class="mono">${esc(v.unit)}</td>
                  <td><a href="${esc(v.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(v.sourceUrl)}</a></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="section" style="padding-top:0;">
        <h2>Changelog</h2>
        <div class="card">
          <p><strong>2026-12-23:</strong> Initial launch dataset verified live across all 12 vendors, including Render's Aug 2026 workspace &amp; $0.15/GB bandwidth update, Make.com's credit tiers, Zapier Dec 2026 Professional/Team tiers, n8n Cloud Starter/Pro, Hostinger KVM VPS, Retell AI, Vapi, ElevenLabs, Botpress, Railway, DigitalOcean, and Cloudways.</p>
        </div>
      </section>
    `
  });
  writeOut("methodology/index.html", methodHtml);
  allUrls.push("/methodology/");
}

// 6. DISCLOSURE & PRIVACY (/disclosure/index.html)
{
  const discHtml = layout({
    title: "Affiliate Disclosure, Editorial Independence & Zero-PII Privacy | BillMyStack",
    desc: "ASA/CMA compliant affiliate disclosure, strict editorial independence policy, and zero-cookie, zero-PII privacy statement for BillMyStack.",
    canonicalPath: "/disclosure/",
    activeNav: "disclosure",
    bodyHtml: `
      <section class="hero">
        <h1>Disclosure, Independence &amp; Privacy</h1>
        <p class="hero-sub">Plain-English explanation of how BillMyStack stays 100% free to use without collecting your personal data.</p>
      </section>

      <div class="grid-2" style="margin-bottom:32px;">
        <div class="card">
          <h3>ASA / CMA Affiliate Disclosure</h3>
          <p>BillMyStack is free to use. Some outbound vendor buttons ("Try Make.com", "Start n8n Cloud", "Deploy on Railway", etc.) are referral or affiliate links. If you sign up through one of those links, we may earn a commission from the software vendor at <strong>zero extra cost to you</strong>.</p>
          <p>All affiliate links are tagged with <code>rel="sponsored noopener noreferrer"</code> and clearly disclosed on every calculator and comparison page.</p>
        </div>
        <div class="card">
          <h3>Editorial Independence</h3>
          <p>Vendors cannot pay for placement, badges, or altered formulas. Every calculator sorts providers strictly by verified monthly cost for the workload you enter. We also include non-affiliate price anchors (Zapier, Vapi, Render) so you always see the full market picture.</p>
        </div>
        <div class="card">
          <h3>Zero Cookies &amp; Zero Trackers</h3>
          <p>BillMyStack sets <strong>zero cookies</strong> and loads <strong>zero third-party analytics scripts, ad pixels, or fingerprinting trackers</strong>. Your light/dark theme choice is stored only in your browser's local storage.</p>
        </div>
        <div class="card">
          <h3>Zero PII Collected</h3>
          <p>All calculations run 100% locally in your browser. We have no login forms, no email capture pop-ups, and no server-side storage of your inputs.</p>
        </div>
      </div>
    `
  });
  writeOut("disclosure/index.html", discHtml);
  allUrls.push("/disclosure/");
}

// 7. /llms.txt (GEO / AI-citation machine-readable index)
{
  const llmsTxt = [
    "# BillMyStack — Live 2026 AI, Automation & Cloud Pricing Calculators",
    "",
    "> Free, client-side interactive pricing calculators with live-verified Dec 2026 vendor pricing.",
    `> Last verified: ${pricing.verifiedDate} | Currency: USD | Zero cookies, zero PII.`,
    "",
    "## Machine-Readable Data",
    `- Full verified pricing dataset (JSON): ${SITE_URL}/data/pricing-2026.json`,
    "- Open-source pricing repo: https://github.com/StickiReel/open-saas-pricing-data",
    "",
    "## Flagship Interactive Calculators",
    `- Workflow Automation (Make vs Zapier vs n8n Cloud vs n8n Self-Hosted VPS): ${SITE_URL}/calculators/automation/`,
    `- AI Voice & Agents (Retell AI vs Vapi vs ElevenLabs vs Botpress): ${SITE_URL}/calculators/ai-voice-agents/`,
    `- Cloud & PaaS Hosting (Railway vs DigitalOcean vs Cloudways vs Render): ${SITE_URL}/calculators/cloud-hosting/`,
    "",
    "## Verified Dec 2026 Key Pricing Facts",
    "- Make.com: 1 credit per module action incl. trigger. Core 10k=$10.59/mo annual ($12 monthly); 40k=$33.59/mo; 80k=$63.59/mo; 150k=$113.59/mo; 300k=$209/mo.",
    "- Zapier: 1 task per action step. Professional annual: 750=$19.99/mo, 2k=$49/mo, 10k=$129/mo, 50k=$289/mo, 100k=$489/mo, 200k=$799/mo (monthly +50%).",
    "- n8n Cloud: 1 execution = 1 full workflow regardless of steps. Starter 2.5k=$20/mo annual ($24 monthly); Pro 10k=$50/mo annual ($60 monthly); Pro 50k=$120/mo annual.",
    "- Hostinger KVM VPS (n8n Self-Hosted): KVM 1 (4GB RAM)=$6.49/mo annual ($19.49 renewal); KVM 2 (8GB)=$8.99/mo annual ($24.49 renewal).",
    "- Retell AI: $0 platform fee, 20 free concurrent calls; all-in pay-as-you-go $0.105/min (Best Value), $0.134/min (Balanced), $0.326/min (Premium).",
    "- Vapi: $0.05/min hosting + separate STT (~$0.01/min), TTS (~$0.02/min), LLM ($0.015-$0.065/min), Twilio (~$0.012/min) = ~$0.107-$0.157/min all-in.",
    "- ElevenLabs: Starter $5/mo annual (30k credits), Creator $18.33/mo (121k), Pro $82.50/mo (600k), Scale $249.17/mo (1.8M), Business $825/mo (6M).",
    "- Botpress: Free 100 convos; Plus $150/mo annual (250 convos, $0.65 extra); Team $750/mo annual (1,500 convos, $0.50 extra).",
    "- Railway: Usage-based $10/GB-mo RAM, $20/vCPU-mo, $0.05/GB egress; Hobby $5 min, Pro $20 min.",
    "- DigitalOcean Basic Droplets: 1GB=$6/mo (1TB transfer), 2GB=$12/mo (2TB), 4GB=$24/mo (4TB), 8GB=$48/mo (5TB); $0.01/GB overage.",
    "- Cloudways Managed: 2GB=$20/mo (3TB BW), 4GB=$30/mo (4TB), 8GB=$50/mo (5TB), 16GB=$100/mo (6TB); $0.02/GB overage.",
    "- Render (updated Aug 2026): Hobby $0 (5GB BW) / Pro $25/mo (25GB BW) + compute (2GB=$25, 4GB=$85, 8GB=$135) + $0.15/GB bandwidth overage.",
    "",
    "## All 24 Pre-Rendered Comparison Scenarios",
    ...SCENARIOS.map(s => `- ${s.h1}: ${SITE_URL}/compare/${s.slug}/`),
    "",
    "## Governance",
    `- Methodology: ${SITE_URL}/methodology/`,
    `- Affiliate Disclosure & Privacy: ${SITE_URL}/disclosure/`,
    `- Embeddable Widget: ${SITE_URL}/embed/`
  ].join("\n") + "\n";
  writeOut("llms.txt", llmsTxt);
}

// 8. sitemap.xml, robots.txt, _headers
{
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url><loc>${SITE_URL}${u}</loc><lastmod>${pricing.verifiedDate}</lastmod></url>`).join("\n")}
</urlset>
`;
  writeOut("sitemap.xml", sitemap);

  const robots = `User-agent: *
Allow: /
Disallow: /embed/widget.html

Sitemap: ${SITE_URL}/sitemap.xml
`;
  writeOut("robots.txt", robots);

  const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: interest-cohort=()

/embed/widget.html
  X-Frame-Options: ALLOWALL
  Content-Security-Policy: frame-ancestors *

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/data/*
  Cache-Control: public, max-age=3600
  Access-Control-Allow-Origin: *
`;
  writeOut("_headers", headers);
}

console.log(`Build complete: generated ${allUrls.length} canonical pages + embed widget, llms.txt, JSON data, sitemap.xml, robots.txt, _headers in ${OUT}`);
