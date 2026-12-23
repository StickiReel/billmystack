#!/usr/bin/env node
// BillMyStack static site generator — 100% static, zero cookies, zero trackers, zero PII.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  calculateAutomation,
  calculateAiVoice,
  calculateCloudHosting,
  fmtUsd,
  fmtEur
} from "../src/calculators-engine.mjs";
import { SCENARIOS } from "../src/scenarios.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "site-output");
const SITE_URL = "https://billmystack.com";

const pricing = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pricing-2026.json"), "utf8"));
const affiliates = JSON.parse(fs.readFileSync(path.join(ROOT, "data/affiliates.json"), "utf8"));

const VERIFIED_ISO = pricing.meta?.lastVerified || pricing.verifiedDate || "2026-12-23";
const FX_RATE = pricing.meta?.fxEurToUsd || 1.0678;

function formatHumanDate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!y || !m || !d) return iso;
  return `${d} ${months[m - 1]} ${y}`;
}

const VERIFIED_HUMAN = formatHumanDate(VERIFIED_ISO);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeOut(relPath, content) {
  const full = path.join(OUT, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, content, "utf8");
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function runCalc(type, params) {
  if (type === "automation") return calculateAutomation(pricing, params);
  if (type === "ai_voice_agents") return calculateAiVoice(pricing, params);
  if (type === "cloud_hosting") return calculateCloudHosting(pricing, params);
  throw new Error("Unknown calculator type: " + type);
}

const PRESETS = {
  automation: [
    {
      title: "Solo business syncing orders",
      meta: "2,500 tasks/mo · 3 steps · Annual",
      params: { tasks: 2500, steps: 3, billing: "annual" }
    },
    {
      title: "Growing agency / SMB",
      meta: "50,000 tasks/mo · 5 steps · Annual",
      params: { tasks: 50000, steps: 5, billing: "annual" }
    },
    {
      title: "High-volume ops / AI pipelines",
      meta: "200,000 tasks/mo · 5 steps · Annual",
      params: { tasks: 200000, steps: 5, billing: "annual" }
    }
  ],
  ai_voice_agents: [
    {
      title: "Small clinic / local receptionist",
      meta: "1,000 mins · 4-min calls · Balanced · Twilio",
      params: { minutes: 1000, avgCallMin: 4, quality: "balanced", telephony: "twilio", billing: "annual" }
    },
    {
      title: "Busy agency / multi-location",
      meta: "5,000 mins · 4-min calls · Balanced · Twilio",
      params: { minutes: 5000, avgCallMin: 4, quality: "balanced", telephony: "twilio", billing: "annual" }
    },
    {
      title: "High-volume call operation",
      meta: "10,000 mins · 4-min calls · Balanced · Twilio",
      params: { minutes: 10000, avgCallMin: 4, quality: "balanced", telephony: "twilio", billing: "annual" }
    }
  ],
  cloud_hosting: [
    {
      title: "Early-stage app or staging",
      meta: "2 GB RAM · 1 vCPU · 100 GB · 35% active",
      params: { ramGb: 2, vcpu: 1, egressGb: 100, activePct: 35, renderWorkspace: "auto", billing: "monthly" }
    },
    {
      title: "Growing SaaS web app",
      meta: "4 GB RAM · 2 vCPU · 200 GB · 60% active",
      params: { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 60, renderWorkspace: "auto", billing: "monthly" }
    },
    {
      title: "High-traffic agency stack",
      meta: "4 GB RAM · 2 vCPU · 500 GB · 100% active",
      params: { ramGb: 4, vcpu: 2, egressGb: 500, activePct: 100, renderWorkspace: "auto", billing: "monthly" }
    }
  ]
};

function renderSsrVendorRows(calcOut) {
  const maxCost = Math.max(...calcOut.results.map(r => r.monthlyCost), 1);
  return calcOut.results.map(r => {
    const pct = Math.max(2, Math.min(100, Math.round((r.monthlyCost / maxCost) * 100)));
    const aff = affiliates.vendors[r.id] || { url: r.sourceUrl, cta: "Official Pricing", isAffiliate: false };
    const rel = aff.isAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer";
    const rowCls = ["vendor-row", r.isCheapest ? "is-cheapest" : "", r.isAnchor ? "is-anchor" : ""].filter(Boolean).join(" ");

    let tagHtml = "";
    if (r.isCheapest) tagHtml += '<span class="tag tag-lowest">Lowest cost</span>';
    else if (r.isBestValue) tagHtml += '<span class="tag tag-managed">Managed pick</span>';
    if (r.isAnchor) tagHtml += '<span class="tag tag-anchor">Unpaid benchmark</span>';
    if (aff.isAffiliate) tagHtml += '<span class="tag tag-sponsored">Sponsored</span>';

    const eurHtml = r.currency === "EUR" && r.eurCost
      ? `<span class="vendor-eur">(${fmtEur(r.eurCost)})</span>`
      : "";

    return `
      <div class="${rowCls}">
        <div class="vendor-top">
          <div class="vendor-name-wrap">
            <span class="vendor-name">${esc(r.name)}</span>
            ${tagHtml}
          </div>
          <div class="vendor-price-wrap">
            <span class="vendor-price">${fmtUsd(r.monthlyCost)}</span>
            ${eurHtml}
            <span class="vendor-unit">/mo</span>
          </div>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <p class="vendor-breakdown">${esc(r.breakdown)}</p>
        <div class="vendor-verdicts">
          <div class="verdict-good"><strong>Best for:</strong> ${esc(r.bestFor || "")}</div>
          <div class="verdict-warn"><strong>Watch out:</strong> ${esc(r.watchOut || "")}</div>
        </div>
        <div class="vendor-footer">
          <details class="math-drawer">
            <summary>Exact math &amp; official source</summary>
            <div class="math-drawer-body">
              <p class="math-formula">${esc(r.formula || r.breakdown)}</p>
              <div>Selected tier: <strong>${esc(r.tierName)}</strong> · Annualized: <strong>${fmtUsd(r.monthlyCost * 12)}/yr</strong> · Verified ${esc(VERIFIED_ISO)}</div>
            </div>
          </details>
          <a class="vendor-link" href="${esc(aff.url)}" target="_blank" rel="${rel}">${esc(aff.cta || "Official Pricing")} ↗</a>
        </div>
      </div>`;
  }).join("");
}

function renderCalculatorWidget(type, defaults, options = {}) {
  const out = runCalc(type, defaults);
  const billing = out.params.billing || "annual";
  const uid = options.uid || type;
  const showBillingToggle = type !== "cloud_hosting";

  let title = "";
  let subtitle = "";
  let readGuide = "";
  let controlsHtml = "";

  if (type === "automation") {
    title = "Workflow Automation Cost Calculator";
    subtitle = `Make.com vs Zapier vs n8n Cloud (EUR→USD) vs Hostinger KVM VPS · Verified ${VERIFIED_HUMAN}`;
    readGuide = `Sorted lowest-to-highest monthly USD. n8n Cloud is billed in Euros (ECB ${FX_RATE}). Hostinger VPS shows its 24-month upfront intro promo under Annual and standard monthly list under Monthly.`;
    controlsHtml = `
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-tasks">Monthly Tasks / Actions</label>
          <input class="control-num" id="${uid}-tasks" type="number" min="100" max="2000000" step="100" value="${out.params.tasks}" data-param="tasks">
        </div>
        <input type="range" min="500" max="500000" step="500" value="${Math.min(500000, out.params.tasks)}" data-param="tasks" aria-label="Monthly tasks slider">
        <p class="control-hint">Individual steps your automations perform per month (e.g., form received + row added + Slack alert = 3 actions).</p>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-steps">Avg. Action Steps / Workflow</label>
          <input class="control-num" id="${uid}-steps" type="number" min="1" max="25" step="1" value="${out.params.steps}" data-param="steps">
        </div>
        <input type="range" min="1" max="20" step="1" value="${Math.min(20, out.params.steps)}" data-param="steps" aria-label="Average action steps slider">
        <p class="control-hint">Steps inside one typical automation. Longer workflows heavily favour n8n, which bills once per full run.</p>
      </div>`;
  } else if (type === "ai_voice_agents") {
    title = "AI Voice Agent Cost Calculator";
    subtitle = `Retell AI vs Vapi (all-in stack) vs ElevenLabs vs Botpress · Verified ${VERIFIED_HUMAN}`;
    readGuide = "Sorted lowest-to-highest monthly USD. Vapi includes Deepgram STT, LLM, ElevenLabs TTS, and optional Twilio PSTN; note Vapi PAYG caps at 4 concurrent calls vs Retell's 20.";
    const q = out.params.quality || "balanced";
    const tel = out.params.telephony || "twilio";
    controlsHtml = `
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-mins">Voice Minutes / Month</label>
          <input class="control-num" id="${uid}-mins" type="number" min="50" max="200000" step="50" value="${out.params.minutes}" data-param="minutes">
        </div>
        <input type="range" min="100" max="20000" step="100" value="${Math.min(20000, out.params.minutes)}" data-param="minutes" aria-label="Voice minutes per month slider">
        <p class="control-hint">Total combined length of all inbound and outbound AI calls in a month.</p>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-avg">Avg. Call Length (min)</label>
          <input class="control-num" id="${uid}-avg" type="number" min="1" max="30" step="1" value="${out.params.avgCallMin}" data-param="avgCallMin">
        </div>
        <input type="range" min="1" max="15" step="1" value="${Math.min(15, out.params.avgCallMin)}" data-param="avgCallMin" aria-label="Average call length slider">
        <p class="control-hint">Typical call duration. Matters mainly for Botpress, which charges per conversation rather than per minute.</p>
      </div>
      <fieldset class="radio-fieldset">
        <legend>Voice + AI Quality Tier</legend>
        <div class="seg-group">
          <label class="seg-opt"><input type="radio" name="${uid}-quality" value="budget" data-param="quality" ${q === "budget" ? "checked" : ""}><span>Fast / Budget</span></label>
          <label class="seg-opt"><input type="radio" name="${uid}-quality" value="balanced" data-param="quality" ${q === "balanced" ? "checked" : ""}><span>Balanced</span></label>
          <label class="seg-opt"><input type="radio" name="${uid}-quality" value="premium" data-param="quality" ${q === "premium" ? "checked" : ""}><span>Flagship</span></label>
        </div>
        <p class="control-hint">Balanced fits most receptionists and support lines; Flagship raises per-minute LLM cost sharply.</p>
      </fieldset>
      <fieldset class="radio-fieldset">
        <legend>Vapi Phone Line / Telephony</legend>
        <div class="seg-group">
          <label class="seg-opt"><input type="radio" name="${uid}-tel" value="twilio" data-param="telephony" ${tel === "twilio" ? "checked" : ""}><span>Twilio PSTN (+$0.012)</span></label>
          <label class="seg-opt"><input type="radio" name="${uid}-tel" value="sip" data-param="telephony" ${tel === "sip" ? "checked" : ""}><span>SIP / WebRTC ($0)</span></label>
        </div>
        <p class="control-hint">Use Twilio for standard phone numbers; use SIP/WebRTC ($0/min on Vapi) for browser widgets or BYO SIP trunk.</p>
      </fieldset>`;
  } else {
    title = "Cloud & PaaS Hosting Cost Calculator";
    subtitle = `DigitalOcean vs Cloudways Velocity (Node.js) vs Railway vs Render · Verified ${VERIFIED_HUMAN}`;
    readGuide = "Sorted lowest-to-highest monthly USD. Only Railway discounts idle time; Render charges $0.15/GB outbound bandwidth overage past its workspace allowance.";
    const rws = out.params.renderWorkspace || "auto";
    controlsHtml = `
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-ram">RAM Required (GB)</label>
          <input class="control-num" id="${uid}-ram" type="number" min="0.5" max="32" step="0.5" value="${out.params.ramGb}" data-param="ramGb">
        </div>
        <input type="range" min="0.5" max="32" step="0.5" value="${out.params.ramGb}" data-param="ramGb" aria-label="RAM required in GB slider">
        <p class="control-hint">Server memory. Small apps run fine on 1–2 GB; growing production apps typically need 4–8 GB.</p>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-cpu">vCPU Cores</label>
          <input class="control-num" id="${uid}-cpu" type="number" min="0.5" max="16" step="0.5" value="${out.params.vcpu}" data-param="vcpu">
        </div>
        <input type="range" min="0.5" max="16" step="0.5" value="${out.params.vcpu}" data-param="vcpu" aria-label="vCPU cores slider">
        <p class="control-hint">Processing power. 1–2 vCPU covers most standard web apps and APIs.</p>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-egress">Monthly Bandwidth / Egress (GB)</label>
          <input class="control-num" id="${uid}-egress" type="number" min="5" max="5000" step="5" value="${out.params.egressGb}" data-param="egressGb">
        </div>
        <input type="range" min="5" max="2000" step="5" value="${Math.min(2000, out.params.egressGb)}" data-param="egressGb" aria-label="Monthly outbound bandwidth slider">
        <p class="control-hint">Data your server sends out to visitors' browsers and API clients (pages, images, JSON). Where hidden PaaS bills happen.</p>
      </div>
      <div class="control-group">
        <div class="control-header">
          <label for="${uid}-act">Active Utilization (%)</label>
          <input class="control-num" id="${uid}-act" type="number" min="10" max="100" step="5" value="${out.params.activePct}" data-param="activePct">
        </div>
        <input type="range" min="10" max="100" step="5" value="${out.params.activePct}" data-param="activePct" aria-label="Active utilization percentage slider">
        <p class="control-hint">How much of the month your app is actively working. Only Railway discounts idle time; VMs &amp; Render bill 100% flat.</p>
      </div>
      <fieldset class="radio-fieldset">
        <legend>Render Workspace Tier</legend>
        <div class="seg-group">
          <label class="seg-opt"><input type="radio" name="${uid}-rws" value="auto" data-param="renderWorkspace" ${rws === "auto" ? "checked" : ""}><span>Auto</span></label>
          <label class="seg-opt"><input type="radio" name="${uid}-rws" value="hobby" data-param="renderWorkspace" ${rws === "hobby" ? "checked" : ""}><span>Hobby ($0)</span></label>
          <label class="seg-opt"><input type="radio" name="${uid}-rws" value="pro" data-param="renderWorkspace" ${rws === "pro" ? "checked" : ""}><span>Pro ($25)</span></label>
        </div>
        <p class="control-hint">Hobby ($0/mo, 5 GB BW) fits solo experiments; Pro ($25/mo, 25 GB BW) is standard for production teams.</p>
      </fieldset>`;
  }

  const presetButtons = (PRESETS[type] || []).map(p => `
    <button type="button" class="preset-btn" data-preset="${esc(JSON.stringify(p.params))}">
      <span class="preset-title">${esc(p.title)}</span>
      <span class="preset-meta">${esc(p.meta)}</span>
    </button>`).join("");

  return `
  <div class="calc-card" data-calc-type="${type}" data-default-billing="${billing}">
    <div class="calc-top">
      <div class="calc-title-wrap">
        <h2>${esc(title)}</h2>
        <p>${esc(subtitle)}</p>
      </div>
      <div class="calc-actions">
        ${showBillingToggle ? `
        <div class="billing-toggle" role="group" aria-label="Billing cycle">
          <button type="button" class="billing-opt ${billing === "annual" ? "active" : ""}" data-billing="annual">Annual</button>
          <button type="button" class="billing-opt ${billing === "monthly" ? "active" : ""}" data-billing="monthly">Monthly</button>
        </div>` : ""}
        <button type="button" class="btn-outline btn-sm" data-copy-md>Copy Markdown Table</button>
        <button type="button" class="btn-outline btn-sm" data-copy-link>Copy Link</button>
      </div>
    </div>
    <div class="preset-strip">
      <p class="preset-label">Not sure what numbers to enter? Start with a real-world preset:</p>
      <div class="preset-grid">${presetButtons}</div>
    </div>
    <div class="calc-body">
      <div class="calc-controls">
        ${controlsHtml}
      </div>
      <div class="calc-results" aria-live="polite">
        <p class="read-guide">${esc(readGuide)}</p>
        <div class="savings-banner" data-savings-banner>${esc(out.headlineSavings)}</div>
        <div class="vendor-list" data-vendor-list>
          ${renderSsrVendorRows(out)}
        </div>
        <div class="disclosure-inline">
          <strong>Affiliate &amp; Editorial Disclosure:</strong> Prices are verified live from official vendor pages (${VERIFIED_HUMAN}) and ranked strictly lowest monthly cost to highest. Active partner links are clearly marked Sponsored. <a href="/disclosure/">Read our full disclosure &amp; privacy policy</a> · Stuck choosing? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a>.
        </div>
      </div>
    </div>
  </div>`;
}

function renderPromiseBanner() {
  return `
  <section class="promise-section" aria-labelledby="promise-heading">
    <h2 id="promise-heading">Our Promise: Straight Numbers, Straight Answers</h2>
    <p class="section-sub" style="margin-bottom:0;">Most comparison sites hide behind stale blog posts and ranked-by-commission lists. Here is our public standard—hold us to it.</p>
    <div class="promise-grid">
      <div class="promise-item">
        <h3>48-Hour Accuracy Guarantee</h3>
        <p>Spot a stale price, wrong tier, or outdated calculator figure? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a> with the vendor link. We will verify it against the official pricing page, fix the calculator and open JSON dataset, and log the update in our public changelog within 48 hours.</p>
      </div>
      <div class="promise-item">
        <h3>Real Plain-English Help — Zero Upsell</h3>
        <p>Stuck choosing between two tools or want a quick sanity check on your stack? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a> with what you're trying to run. We'll reply with a straight, plain-English answer—and if the free tier or an unpaid tool fits you best, we'll tell you.</p>
      </div>
      <div class="promise-item">
        <h3>Zero Pay-to-Rank Promise</h3>
        <p>Vendors cannot pay for placement, badges, or softened caveats. Every calculator sorts strictly from lowest verified monthly cost to highest and permanently includes unpaid benchmarks—Zapier, Vapi, and Render.</p>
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
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${SITE_URL}/og-card.svg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/assets/styles.css">
  ${ldScripts}
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to content</a>
  <header class="site-header">
    <div class="container header-inner">
      <div class="header-top">
        <a class="brand" href="/">
          <span class="brand-mark" aria-hidden="true">B$</span>
          <span>BillMyStack</span>
        </a>
        <button id="theme-toggle" class="theme-btn" type="button" aria-pressed="false" style="order:3;">Dark</button>
      </div>
      <nav class="nav-links" aria-label="Main navigation">
        <a href="/calculators/automation/" class="${activeNav === "automation" ? "active" : ""}">Automation</a>
        <a href="/calculators/ai-voice-agents/" class="${activeNav === "ai_voice_agents" ? "active" : ""}">AI Voice</a>
        <a href="/calculators/cloud-hosting/" class="${activeNav === "cloud_hosting" ? "active" : ""}">Cloud &amp; PaaS</a>
        <a href="/embed/" class="${activeNav === "embed" ? "active" : ""}">Embed</a>
        <a href="/methodology/" class="${activeNav === "methodology" ? "active" : ""}">Methodology</a>
      </nav>
    </div>
  </header>

  <main id="main-content" class="container">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <strong>BillMyStack</strong> — Independent 2026 software cost benchmarks. Verified ${VERIFIED_HUMAN}. Zero cookies, zero trackers, zero PII. Questions: <a href="mailto:hello@billmystack.com">hello@billmystack.com</a>.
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

// Copy static assets & clean JSON data
writeOut("assets/styles.css", fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8"));
writeOut("assets/client.js", fs.readFileSync(path.join(ROOT, "src/client.js"), "utf8"));
writeOut("assets/calculators-engine.mjs", fs.readFileSync(path.join(ROOT, "src/calculators-engine.mjs"), "utf8"));
writeOut("data/pricing-2026.json", JSON.stringify(pricing, null, 2) + "\n");
writeOut("data/affiliates.json", JSON.stringify(affiliates, null, 2) + "\n");

// SVG Favicon + Editorial OG Social Card
writeOut("favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#111315"/><rect x="5" y="5" width="54" height="54" rx="7" fill="none" stroke="#FAF9F6" stroke-width="2.5"/><text x="32" y="42" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="28" font-weight="800" fill="#FAF9F6">B$</text></svg>\n`);

writeOut("og-card.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#FAF9F6"/><rect x="48" y="48" width="1104" height="534" rx="12" fill="#FFFFFF" stroke="#E5E2DC" stroke-width="2"/><text x="96" y="138" font-family="ui-monospace,Menlo,monospace" font-size="22" font-weight="700" fill="#6D737F" letter-spacing="2">BILLMYSTACK · VERIFIED ${VERIFIED_HUMAN.toUpperCase()}</text><text x="96" y="246" font-family="Georgia,serif" font-size="62" font-weight="600" fill="#111315">See what your software stack</text><text x="96" y="324" font-family="Georgia,serif" font-size="62" font-weight="600" fill="#111315">actually costs before the invoice.</text><text x="96" y="410" font-family="-apple-system,Segoe UI,sans-serif" font-size="28" fill="#4C525E">Workflow Automation · AI Voice Agents · Cloud &amp; PaaS Hosting</text><text x="96" y="516" font-family="ui-monospace,Menlo,monospace" font-size="22" fill="#0E6B4B">12 official vendor pricing pages verified weekly · Zero cookies · Zero pay-to-rank</text></svg>\n`);

const allUrls = [];

// ================= 1. HOMEPAGE (/) =================
const exAuto = calculateAutomation(pricing, { tasks: 50000, steps: 5, billing: "annual" });
const exAutoZap = exAuto.results.find(r => r.id === "zapier");
const exAutoMake = exAuto.results.find(r => r.id === "make");
const exAutoN8n = exAuto.results.find(r => r.id === "n8n_cloud");
const exAutoVps = exAuto.results.find(r => r.id === "hostinger_vps");

const exVoice = calculateAiVoice(pricing, { minutes: 1000, avgCallMin: 4, quality: "balanced", billing: "annual", telephony: "twilio" });
const exVoiceVapi = exVoice.results.find(r => r.id === "vapi");
const exVoiceRetell = exVoice.results.find(r => r.id === "retell");
const exVoiceBp = exVoice.results.find(r => r.id === "botpress");
const exVoiceEl = exVoice.results.find(r => r.id === "elevenlabs");

const exCloud = calculateCloudHosting(pricing, { ramGb: 4, vcpu: 2, egressGb: 500, activePct: 100, billing: "monthly", renderWorkspace: "auto" });
const exCloudDo = exCloud.results.find(r => r.id === "digitalocean");
const exCloudCw = exCloud.results.find(r => r.id === "cloudways");
const exCloudRail = exCloud.results.find(r => r.id === "railway");
const exCloudRender = exCloud.results.find(r => r.id === "render");

const autoScenarios = SCENARIOS.filter(s => s.calculator === "automation");
const voiceScenarios = SCENARIOS.filter(s => s.calculator === "ai_voice_agents");
const cloudScenarios = SCENARIOS.filter(s => s.calculator === "cloud_hosting");

const homeHtml = layout({
  title: "BillMyStack — See What Your Software Stack Actually Costs (2026)",
  desc: "Independent, zero-tracking 2026 pricing calculators for workflow automation (Make, Zapier, n8n), AI voice agents (Retell, Vapi, ElevenLabs, Botpress), and cloud hosting (DigitalOcean, Cloudways Velocity, Railway, Render).",
  canonicalPath: "/",
  activeNav: "home",
  jsonLd: [{
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "BillMyStack",
    "url": SITE_URL,
    "description": "Independent interactive workflow automation, AI voice agent, and cloud hosting cost calculators verified weekly against official vendor pricing pages."
  }],
  bodyHtml: `
  <section class="hero">
    <p class="eyebrow">12 vendors verified live · ${VERIFIED_HUMAN} · Zero cookies, zero sign-up</p>
    <h1>See what your software stack actually costs before the invoice lands.</h1>
    <p class="hero-sub">Headline pricing pages hide the fees that double your bill: per-step automation tasks, unbundled AI voice APIs, and cloud bandwidth overages. Enter your real usage and compare 12 major providers side by side in 30 seconds.</p>
    <div class="value-strip">
      <div class="value-item"><strong>Real invoice math</strong>Includes triggers, pass-through AI APIs, seat caps, and bandwidth overages.</div>
      <div class="value-item"><strong>Plain-English trade-offs</strong>Shows when the cheapest option is worth it—and when it isn't.</div>
      <div class="value-item"><strong>Zero pay-to-rank</strong>Sorted strictly lowest cost to highest, including unpaid benchmarks (Zapier, Vapi, Render).</div>
    </div>
    <div class="hero-actions">
      <a class="btn-primary" href="#calculator-hub">Compare Your Stack Free →</a>
      <a class="btn-outline" href="/methodology/">See How We Verify Prices</a>
    </div>
    <p class="trust-micro">Runs 100% in your browser. No account, no credit card, no cookies, no tracking.</p>
  </section>

  <section id="calculator-hub" class="section" style="padding-top:8px;">
    <h2>Pick a category and test your real numbers</h2>
    <p class="section-sub">Compare Make, Zapier &amp; n8n, AI voice agents, or cloud &amp; PaaS hosting on identical workloads.</p>
    <div class="tab-bar" role="tablist" aria-label="Calculator categories">
      <button type="button" class="tab-btn active" role="tab" aria-selected="true" data-home-tab="automation">1. Workflow Automation</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-home-tab="ai_voice_agents">2. AI Voice Agents</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-home-tab="cloud_hosting">3. Cloud &amp; PaaS Hosting</button>
    </div>

    <div data-home-panel="automation">
      ${renderCalculatorWidget("automation", { tasks: 50000, steps: 5, billing: "annual" }, { uid: "home-auto" })}
    </div>
    <div data-home-panel="ai_voice_agents" style="display:none">
      ${renderCalculatorWidget("ai_voice_agents", { minutes: 1000, avgCallMin: 4, quality: "balanced", telephony: "twilio", billing: "annual" }, { uid: "home-voice" })}
    </div>
    <div data-home-panel="cloud_hosting" style="display:none">
      ${renderCalculatorWidget("cloud_hosting", { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 60, renderWorkspace: "auto", billing: "monthly" }, { uid: "home-cloud" })}
    </div>
  </section>

  <section class="section">
    <h2>Built for the person paying the bill—and the person building the stack</h2>
    <div class="grid-2" style="margin-top:18px;">
      <div class="card">
        <h3>Founders, Small Business Owners &amp; Agencies</h3>
        <p><strong>You don't speak cloud jargon. You just want to stop overpaying.</strong></p>
        <p>You're connecting apps, pricing an AI phone receptionist, or hosting a client site, and the monthly bills keep creeping up.</p>
        <p><strong>What you get here:</strong> Plain-English presets, clear monthly and annual totals in USD, and honest warnings before you accidentally pick a DIY Linux server you don't have time to manage.</p>
      </div>
      <div class="card">
        <h3>Engineers, Ops Leads &amp; Technical Builders</h3>
        <p><strong>You want exact metered unit economics—not 12 pricing PDFs.</strong></p>
        <p>You need to know the exact crossover point where per-step billing explodes, where Vapi's concurrency cap bites, or where Render's $0.15/GB egress overtakes flat compute.</p>
        <p><strong>What you get here:</strong> Expandable step-by-step formulas, dated ECB EUR/USD conversion (${FX_RATE} on ${VERIFIED_HUMAN}), direct official source links, open JSON, and 1-click Markdown export.</p>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>Why headline prices rarely match your real monthly bill</h2>
    <p class="section-sub">Software vendors rarely price the same thing the same way. Here is what happens when you run real workloads through verified ${VERIFIED_HUMAN} pricing:</p>

    <article class="worked-card">
      <h3>1. Workflow Automation: The Per-Step Trap</h3>
      <p class="worked-scenario"><strong>Scenario:</strong> A growing business running 10,000 automated workflows a month with 5 action steps each (50,000 billable actions/month, annual billing).</p>
      <ul class="worked-list">
        <li><strong>Zapier (${exAutoZap.tierName}):</strong> ${fmtUsd(exAutoZap.monthlyCost)}/mo (${fmtUsd(exAutoZap.monthlyCost * 12)}/yr) — and $433.50/mo billed monthly. Includes only 1 user seat; every action step bills separately.</li>
        <li><strong>Make.com (${exAutoMake.tierName}):</strong> ${fmtUsd(exAutoMake.monthlyCost)}/mo — counts trigger + 5 actions = 60,000 credits. Saves ${fmtUsd(exAutoZap.monthlyCost - exAutoMake.monthlyCost)}/mo vs Zapier.</li>
        <li><strong>n8n Cloud (${exAutoN8n.tierName}):</strong> ${fmtEur(exAutoN8n.eurCost)}/mo (~${fmtUsd(exAutoN8n.monthlyCost)}/mo at ECB ${FX_RATE}) — bills once per full workflow run with unlimited users.</li>
        <li><strong>n8n Self-Hosted (Hostinger KVM 1 VPS):</strong> ${fmtUsd(exAutoVps.monthlyCost)}/mo on a 24-month upfront intro promo ($19.49/mo standard monthly list), $0 per-execution fee.</li>
      </ul>
      <div class="caveat-box"><strong>Who should NOT pick the cheapest option:</strong> Don't pick self-hosted n8n just to save ~$47/mo if nobody on your team wants to maintain Linux security patches, SSL certificates, Docker updates, and database backups. For most non-technical teams, managed Make.com or n8n Cloud is the real sweet spot.</div>
      <a class="btn-outline btn-sm" href="/calculators/automation/">Test your own workflow volume →</a>
    </article>

    <article class="worked-card">
      <h3>2. AI Voice Agents: The "$0.05/min" Mirage</h3>
      <p class="worked-scenario"><strong>Scenario:</strong> A clinic or service business running an AI phone receptionist for 1,000 minutes/month (4-minute calls, balanced quality, Twilio phone line, annual billing).</p>
      <ul class="worked-list">
        <li><strong>Vapi (All-in stack):</strong> Headline says $0.05/min—add Deepgram STT ($0.01), LLM ($0.032), ElevenLabs TTS ($0.02), and Twilio ($0.012) and your real bill is <strong>${fmtUsd(exVoiceVapi.monthlyCost)}/mo</strong> ($112/mo on free SIP/WebRTC), with a <strong>4-simultaneous-call</strong> PAYG cap.</li>
        <li><strong>Retell AI (Pay-as-you-go):</strong> <strong>${fmtUsd(exVoiceRetell.monthlyCost)}/mo</strong> ($0.134/min all-in, $0 base fee) with <strong>20 free simultaneous call lines</strong> and one unified invoice.</li>
        <li><strong>Botpress (${exVoiceBp.tierName}):</strong> <strong>${fmtUsd(exVoiceBp.monthlyCost)}/mo</strong> annual ($0.65 per extra conversation)—great for long support chats, steep for brief 1–2 minute phone calls.</li>
        <li><strong>ElevenLabs (${exVoiceEl.tierName}):</strong> <strong>${fmtUsd(exVoiceEl.monthlyCost)}/mo</strong> at 1,000 mins (650k credits crosses Pro's 600k cap)—yet at 10,000 mins/mo, ElevenLabs ($915/mo) undercuts Vapi, Botpress, and Retell by $325–$425/mo.</li>
      </ul>
      <div class="caveat-box"><strong>Who should NOT pick the cheapest option:</strong> Vapi wins on raw per-minute math at 1,000 minutes, but skip it if you don't want to manage multiple API keys and separate vendor bills—or if peak hours mean more than 4 callers ringing at once without paying for extra lines.</div>
      <a class="btn-outline btn-sm" href="/calculators/ai-voice-agents/">Model your AI voice minutes →</a>
    </article>

    <article class="worked-card">
      <h3>3. Cloud &amp; PaaS Hosting: The Bandwidth Trap</h3>
      <p class="worked-scenario"><strong>Scenario:</strong> A production web app needing 4 GB RAM, 2 vCPU, and 500 GB/month of outbound bandwidth (egress), running 24/7.</p>
      <ul class="worked-list">
        <li><strong>DigitalOcean Droplets (${exCloudDo.tierName}):</strong> <strong>${fmtUsd(exCloudDo.monthlyCost)}/mo</strong> flat (4,000 GB transfer included; $0.01/GB overage).</li>
        <li><strong>Cloudways Velocity (Managed Node.js):</strong> <strong>${fmtUsd(exCloudCw.monthlyCost)}/mo</strong> managed with 24/7 support and 4,000 GB bandwidth included.</li>
        <li><strong>Railway (Usage-based PaaS):</strong> <strong>${fmtUsd(exCloudRail.monthlyCost)}/mo</strong> at 100% 24/7 utilization ($40 RAM + $40 vCPU + $25 egress)—yet drops sharply for low-utilization or staging apps.</li>
        <li><strong>Render (Price anchor):</strong> <strong>${fmtUsd(exCloudRender.monthlyCost)}/mo</strong> ($25 Pro + $85 2c-4g + ${fmtUsd(exCloud.derived.renderOverage)} in $0.15/GB bandwidth overages).</li>
      </ul>
      <div class="caveat-box"><strong>Who should NOT pick the cheapest option:</strong> Skip DigitalOcean Droplets if you don't want to manage Linux patching, SSL, and backups yourself—and skip Cloudways Velocity if your backend is Python, Go, Rust, or custom Docker (Velocity is managed Node.js).</div>
      <a class="btn-outline btn-sm" href="/calculators/cloud-hosting/">Check your hosting &amp; egress bill →</a>
    </article>
  </section>

  <section class="section">
    <h2>How it works in under 60 seconds</h2>
    <div class="grid-3" style="margin-top:18px;">
      <div class="card">
        <span class="step-num">STEP 01</span>
        <h3>Pick a preset—or enter your real numbers</h3>
        <p>Start with a plain-English scenario (like Solo business syncing orders or Clinic AI receptionist) or drag the sliders to match your monthly usage. No jargon required.</p>
      </div>
      <div class="card">
        <span class="step-num">STEP 02</span>
        <h3>See every provider ranked lowest-to-highest</h3>
        <p>We convert incompatible billing units (credits, tasks, executions, minutes, conversations, GB egress) into one honest monthly USD total with EUR and promo caveats inline.</p>
      </div>
      <div class="card">
        <span class="step-num">STEP 03</span>
        <h3>Inspect the exact math before you switch</h3>
        <p>Open any vendor row to see the exact formula, unit rates, concurrency or seat limits, and official pricing link—or copy a clean Markdown table straight into your team doc.</p>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>What you get—without signing up or giving us your email</h2>
    <div class="grid-4" style="margin-top:18px;">
      <div class="card">
        <h3>Catch hidden fees before they hit your card</h3>
        <p>Stop getting blindsided by month-two overage bills. Models Make trigger credits, Vapi pass-through STT/LLM/TTS/Twilio layers, Render's $0.15/GB egress overage, and Hostinger's 24-month promo vs renewal pricing.</p>
      </div>
      <div class="card">
        <h3>Apples-to-apples comparisons across incompatible units</h3>
        <p>Finally compare Zapier, Make, and n8n—or Retell, Vapi, ElevenLabs, and Botpress—on the exact same workload, backed by our open MIT-licensed JSON dataset.</p>
      </div>
      <div class="card">
        <h3>Honest warnings when "cheapest" is a trap</h3>
        <p>Avoid migrating to a cheaper tool that costs hours of server maintenance or breaks under peak call volume. Every card surfaces DIY Linux ops, concurrency caps, seat limits, and stack scope.</p>
      </div>
      <div class="card">
        <h3>Zero tracking, zero pop-ups, zero sales calls</h3>
        <p>Use every calculator freely and leave with an answer, not a spam drip campaign. 100% static client-side execution, zero cookies, zero third-party analytics, zero PII.</p>
      </div>
    </div>
  </section>

  ${renderPromiseBanner()}

  <section class="section">
    <h2>Every figure comes from live official vendor pages</h2>
    <div class="grid-3" style="margin-top:18px;">
      <div class="card">
        <h3>Weekly live verification</h3>
        <p>Every tier, credit cap, and overage rate across all 12 vendors is checked directly against official vendor pricing URLs (last verified ${VERIFIED_HUMAN}).</p>
      </div>
      <div class="card">
        <h3>Open, inspectable dataset</h3>
        <p>Don't take our word for it—download <a href="/data/pricing-2026.json">pricing-2026.json</a> or open the exact formula drawer inside every vendor result.</p>
      </div>
      <div class="card">
        <h3>Transparent FX &amp; promo rules</h3>
        <p>EUR-billed tools (n8n Cloud) show canonical Euros alongside USD at our dated ECB rate (1 EUR = ${FX_RATE} USD on ${VERIFIED_HUMAN}). Multi-year VPS promos are labelled explicitly.</p>
      </div>
    </div>
    <p style="margin-top:16px;font-size:0.9rem;"><a href="/methodology/">Read Full Methodology &amp; Changelog →</a> · <a href="/disclosure/">Read Affiliate &amp; Privacy Disclosure →</a></p>
  </section>

  <section class="section">
    <h2>Honest answers to sceptical questions</h2>
    <div class="faq-list" style="margin-top:16px;">
      <div class="faq-item">
        <h3>Are you just recommending whichever company pays the highest commission?</h3>
        <p>No. Every calculator sorts strictly from lowest verified monthly cost to highest—commission status never touches the math or sort order. We permanently include Zapier, Vapi, and Render with zero affiliate relationship as honest market benchmarks, and every card lists who should NOT choose it.</p>
      </div>
      <div class="faq-item">
        <h3>How often are prices updated—and what if a vendor changed pricing yesterday?</h3>
        <p>We audit all 12 official vendor pricing pages weekly and timestamp every update on our Methodology page and in pricing-2026.json. If a vendor changes a tier between audits and you catch it first, email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a> and we will verify, fix, and log it within 48 hours.</p>
      </div>
      <div class="faq-item">
        <h3>Do I need to create an account, enter my email, or connect a credit card?</h3>
        <p>No. Every calculator runs locally in your browser. We set zero cookies, load zero third-party ad or analytics trackers, and collect zero personal data.</p>
      </div>
      <div class="faq-item">
        <h3>I'm not technical—will I actually understand the results?</h3>
        <p>Yes. Every calculator opens with 1-click plain-English presets (like Solo business syncing orders or Clinic AI receptionist), explains every slider without jargon, and spells out in one sentence whether a cheaper option requires technical server maintenance.</p>
      </div>
      <div class="faq-item">
        <h3>Why does my real invoice look different from the headline price on a vendor's homepage?</h3>
        <p>Four reasons: (1) billing units don't match—Zapier bills per action step while Make counts triggers too and n8n bills per full run; (2) pass-through APIs—Vapi's $0.05/min fee excludes STT, LLM, voice, and phone carrier costs; (3) overages—Render charges $0.15/GB past 25 GB on Pro; and (4) billing cycles—monthly plans cost 17%–50% more than annual, while VPS promos require 24 months upfront. All figures are official list prices excluding VAT/sales tax.</p>
      </div>
    </div>
  </section>

  <section class="section">
    <h2>24 Verified 2026 Cost Scenarios</h2>
    <p class="section-sub">Deep-dive breakdowns pre-loaded with real workloads and live calculators.</p>
    <div class="grid-3">
      <div class="card">
        <h3>Workflow Automation</h3>
        <ul class="scenario-list">${autoScenarios.map(s => `<li><a href="/compare/${s.slug}/">${esc(s.h1)}</a></li>`).join("")}</ul>
      </div>
      <div class="card">
        <h3>AI Voice &amp; Agents</h3>
        <ul class="scenario-list">${voiceScenarios.map(s => `<li><a href="/compare/${s.slug}/">${esc(s.h1)}</a></li>`).join("")}</ul>
      </div>
      <div class="card">
        <h3>Cloud &amp; PaaS Hosting</h3>
        <ul class="scenario-list">${cloudScenarios.map(s => `<li><a href="/compare/${s.slug}/">${esc(s.h1)}</a></li>`).join("")}</ul>
      </div>
    </div>
  </section>

  <section class="cta-band">
    <h2>Check your real stack bill in 30 seconds</h2>
    <p>Pick a calculator, test your numbers, and see where your money is actually going—free, private, no sign-up.</p>
    <div class="hero-actions">
      <a class="btn-primary" href="/calculators/automation/">Automation Calculator →</a>
      <a class="btn-outline" href="/calculators/ai-voice-agents/">AI Voice Calculator →</a>
      <a class="btn-outline" href="/calculators/cloud-hosting/">Cloud &amp; PaaS Calculator →</a>
    </div>
    <p class="trust-micro">Want a quick human sanity check on your stack? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a>.</p>
  </section>`
});
writeOut("index.html", homeHtml);
allUrls.push("/");

// ================= 2. THREE DEDICATED CALCULATOR PAGES =================
const calcPages = [
  {
    type: "automation",
    path: "/calculators/automation/",
    title: "Workflow Automation Cost Calculator (2026) — Make vs Zapier vs n8n | BillMyStack",
    desc: "Compare real monthly bills for Make.com, Zapier, n8n Cloud (EUR/USD), and self-hosted n8n on Hostinger KVM VPS. Verified Dec 2026.",
    h1: "Workflow Automation Cost Calculator (2026)",
    intro: "For founders, agencies, and ops teams connecting everyday business apps (CRM, email, spreadsheets, invoicing, AI). Automation bills spiral because each vendor counts work differently: Zapier bills every single action step, Make bills every step plus the trigger, and n8n bills once per full workflow run.",
    defaults: { tasks: 50000, steps: 5, billing: "annual" },
    whoShouldNot: [
      "<strong>Skip Self-Hosted n8n (Hostinger KVM VPS)</strong> if you don't want to manage Linux updates, Docker, SSL, and backups yourself (and note headline rates require a 24-month upfront intro term).",
      "<strong>Skip Zapier at 10k+ tasks/mo</strong> unless you rely on a niche integration Make or n8n lacks—and remember Zapier Professional includes only 1 user seat.",
      "<strong>Watch out on Make.com</strong> if you use frequent polling triggers: every trigger check that fires counts as 1 credit."
    ]
  },
  {
    type: "ai_voice_agents",
    path: "/calculators/ai-voice-agents/",
    title: "AI Voice Agent Cost Calculator (2026) — Retell AI vs Vapi vs ElevenLabs vs Botpress | BillMyStack",
    desc: "Calculate real all-in monthly costs for AI phone agents across Retell AI, Vapi (STT/LLM/TTS/Twilio vs SIP), ElevenLabs, and Botpress.",
    h1: "AI Voice Agent Cost Calculator (2026)",
    intro: "For clinics, service businesses, agencies, and builders pricing AI phone receptionists, appointment bookers, or support agents. Headline rates like '$0.05/min' are misleading when speech-to-text, AI reasoning, voice synthesis, and phone carrier fees are billed separately—or when credit brackets jump abruptly.",
    defaults: { minutes: 1000, avgCallMin: 4, quality: "balanced", telephony: "twilio", billing: "annual" },
    whoShouldNot: [
      "<strong>Skip Vapi</strong> if you want one simple invoice or expect more than 4 simultaneous callers on pay-as-you-go (Core is $29/mo for 10 lines; extra lines $10/mo each).",
      "<strong>Skip Botpress</strong> for short 1–3 minute phone calls: every brief call burns a full $0.50–$0.65 conversation credit.",
      "<strong>Skip ElevenLabs</strong> at low-to-mid volume if you sit just above a credit ceiling (e.g., 650k credits forces Scale)—but re-check it above 6,000+ mins/mo, where it becomes cheapest.",
      "<strong>Watch out on Retell AI</strong> Flagship LLM tier ($0.326/min)—test Balanced ($0.134/min) first before paying 2.4× more."
    ]
  },
  {
    type: "cloud_hosting",
    path: "/calculators/cloud-hosting/",
    title: "Cloud & PaaS Hosting Cost Calculator (2026) — DigitalOcean vs Cloudways Velocity vs Railway vs Render | BillMyStack",
    desc: "Compare RAM, vCPU, active utilization, and outbound bandwidth overages across DigitalOcean, Cloudways Velocity (Node.js), Railway, and Render.",
    h1: "Cloud & PaaS Hosting Cost Calculator (2026)",
    intro: "For SaaS founders, agencies, and developers hosting web apps, APIs, or self-hosted tools. Compute prices look similar on landing pages until outbound bandwidth (egress) hits: Render charges $0.15/GB past its 25 GB Pro allowance—15× DigitalOcean's $0.01/GB rate—while flat VMs bill 100% even when your app sits idle overnight.",
    defaults: { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 60, renderWorkspace: "auto", billing: "monthly" },
    whoShouldNot: [
      "<strong>Skip DigitalOcean Droplets</strong> if you want push-to-deploy Git hosting without managing Linux security patches, SSL, or backups.",
      "<strong>Skip Cloudways Velocity</strong> if your backend is Python, Go, Rust, or custom Docker—Velocity is specifically managed Node.js hosting.",
      "<strong>Skip Render</strong> for media-heavy or high-egress apps unless you put a CDN in front of it to absorb its $0.15/GB overage.",
      "<strong>Skip Railway</strong> for 100% 24/7 high-bandwidth workloads where a flat-rate server costs a third as much."
    ]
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
      "name": cp.h1,
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Any (Web Browser)",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
      "url": SITE_URL + cp.path
    }],
    bodyHtml: `
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> <span>/</span> <span>${esc(cp.h1)}</span></nav>
    <section class="hero hero-compact">
      <p class="eyebrow">Verified live ${VERIFIED_HUMAN} · 100% client-side · Zero cookies</p>
      <h1>${esc(cp.h1)}</h1>
      <p class="hero-sub">${esc(cp.intro)}</p>
    </section>

    ${renderCalculatorWidget(cp.type, cp.defaults, { uid: "page-" + cp.type })}

    <section class="section" style="padding-top:12px;">
      <h2>Who should NOT pick each option</h2>
      <div class="caveat-box" style="margin-top:14px;">
        <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px;">
          ${cp.whoShouldNot.map(item => `<li>${item}</li>`).join("")}
        </ul>
      </div>
    </section>

    <section class="section">
      <h2>Official Vendor Billing Rules Verified (${VERIFIED_HUMAN})</h2>
      <div class="table-wrap" style="margin-top:14px;">
        <table>
          <thead><tr><th>Provider</th><th>Billing Unit</th><th>Verified Billing Rules</th><th>Primary Source</th></tr></thead>
          <tbody>
            ${catVendors.map(v => `
              <tr>
                <td><strong>${esc(v.name)}</strong></td>
                <td class="mono">${esc(v.unit)} (${esc(v.currency || "USD")})</td>
                <td>${esc(v.billingNote)}</td>
                <td><a href="${esc(v.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official pricing ↗</a></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section">
      <h2>Verified ${esc(pricing.categories[cp.type].name)} Scenarios</h2>
      <div class="grid-2" style="margin-top:14px;">
        ${related.map(s => {
          const sOut = runCalc(s.calculator, s.params);
          return `<div class="card"><h3><a href="/compare/${s.slug}/">${esc(s.h1)}</a></h3><p>${esc(s.lead(sOut))}</p></div>`;
        }).join("")}
      </div>
    </section>

    ${renderPromiseBanner()}`
  });
  writeOut(cp.path.slice(1) + "index.html", html);
  allUrls.push(cp.path);
}

// ================= 3. 24 DYNAMIC SCENARIO COMPARISON PAGES =================
const parentMap = {
  automation: { path: "/calculators/automation/", label: "Workflow Automation Calculator" },
  ai_voice_agents: { path: "/calculators/ai-voice-agents/", label: "AI Voice Agent Calculator" },
  cloud_hosting: { path: "/calculators/cloud-hosting/", label: "Cloud & PaaS Calculator" }
};

for (const sc of SCENARIOS) {
  const out = runCalc(sc.calculator, sc.params);
  const leadText = sc.lead(out);
  const faqItems = sc.faqs(out);
  const parent = parentMap[sc.calculator];
  const siblings = SCENARIOS.filter(s => s.calculator === sc.calculator && s.slug !== sc.slug).slice(0, 4);

  const cheapest = out.results[0];
  const bestManaged = out.results.find(r => r.isManaged && !r.isAnchor) || cheapest;
  const anchor = out.results.find(r => r.isAnchor);

  const html = layout({
    title: `${sc.title} | BillMyStack`,
    desc: sc.metaDesc,
    canonicalPath: `/compare/${sc.slug}/`,
    activeNav: sc.calculator,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": sc.title,
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "Any (Web Browser)",
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
        "url": `${SITE_URL}/compare/${sc.slug}/`
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": faqItems.map(f => ({
          "@type": "Question",
          "name": f.q,
          "acceptedAnswer": { "@type": "Answer", "text": f.a }
        }))
      }
    ],
    bodyHtml: `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a> <span>/</span>
      <a href="${parent.path}">${esc(parent.label)}</a> <span>/</span>
      <span>${esc(sc.h1)}</span>
    </nav>

    <section class="hero hero-compact">
      <p class="eyebrow">Verified live ${VERIFIED_HUMAN} · Exact invoice comparison</p>
      <h1>${esc(sc.h1)}</h1>
      <p class="hero-sub">${esc(leadText)}</p>
    </section>

    <div class="answer-box">
      <h2>30-Second Verdict (Verified ${VERIFIED_HUMAN})</h2>
      <p><strong>Lowest managed cost:</strong> ${esc(bestManaged.name)} at <strong>${fmtUsd(bestManaged.monthlyCost)}/mo</strong>${bestManaged.eurCost ? ` (${fmtEur(bestManaged.eurCost)}/mo)` : ""}${anchor && anchor.monthlyCost > bestManaged.monthlyCost ? ` — saves ${fmtUsd((anchor.monthlyCost - bestManaged.monthlyCost) * 12)}/yr vs ${esc(anchor.name)}` : ""}.</p>
      ${cheapest.id !== bestManaged.id ? `<p><strong>Lowest DIY / raw cost:</strong> ${esc(cheapest.name)} at <strong>${fmtUsd(cheapest.monthlyCost)}/mo</strong> — ${esc(cheapest.tierName)}.</p>` : ""}
      <p><strong>Who should NOT switch:</strong> ${esc(sc.whoShouldNotSwitch)}</p>
    </div>

    <section class="section" style="padding-top:10px;">
      <h2>Exact Side-by-Side Cost Table</h2>
      <div class="table-wrap" style="margin-top:14px;">
        <table>
          <thead><tr><th>Provider</th><th>Matched Tier</th><th>Monthly</th><th>Annualized</th><th>Formula &amp; Key Caveat</th></tr></thead>
          <tbody>
            ${out.results.map(r => `
              <tr>
                <td><strong>${esc(r.name)}</strong></td>
                <td>${esc(r.tierName)}</td>
                <td class="mono">${fmtUsd(r.monthlyCost)}${r.eurCost ? ` <span class="vendor-eur">(${fmtEur(r.eurCost)})</span>` : ""}</td>
                <td class="mono">${fmtUsd(r.monthlyCost * 12)}/yr</td>
                <td>${esc(r.formula || r.breakdown)}<br><span style="font-size:0.8rem;color:var(--text-subtle);">Watch out: ${esc(r.watchOut || "")}</span></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" style="padding-top:10px;">
      <h2>Adjust these numbers for your own workload</h2>
      ${renderCalculatorWidget(sc.calculator, sc.params, { uid: "cmp-" + sc.slug })}
    </section>

    <section class="section">
      <h2>Frequently Asked Questions</h2>
      <div class="faq-list" style="margin-top:14px;">
        ${faqItems.map(f => `<div class="faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`).join("")}
      </div>
    </section>

    <div class="caveat-box" style="background:var(--surface-alt);border-color:var(--border-strong);">
      <strong>Our 48-Hour Accuracy Guarantee:</strong> Verified ${VERIFIED_HUMAN} from official vendor pricing pages. Spot an outdated figure or want a quick plain-English sanity check? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a>.
    </div>

    <section class="section">
      <h2>Related 2026 Comparisons</h2>
      <div class="grid-2" style="margin-top:14px;">
        ${siblings.map(s => `<div class="card"><h3><a href="/compare/${s.slug}/">${esc(s.h1)}</a></h3><p>${esc(s.metaDesc)}</p></div>`).join("")}
      </div>
      <p style="margin-top:16px;"><a class="btn-outline btn-sm" href="${parent.path}">← Back to full ${esc(parent.label)}</a></p>
    </section>`
  });

  writeOut(`compare/${sc.slug}/index.html`, html);
  allUrls.push(`/compare/${sc.slug}/`);
}

// ================= 4. EMBED GENERATOR & WIDGET =================
const embedHtml = layout({
  title: "Embed a Free Live Software Pricing Calculator | BillMyStack",
  desc: "Embed a free, zero-cookie, auto-updated 2026 SaaS, AI voice, or cloud pricing calculator into your blog post, agency proposal, or docs.",
  canonicalPath: "/embed/",
  activeNav: "embed",
  bodyHtml: `
  <section class="hero hero-compact">
    <p class="eyebrow">Free embed · Auto-updated weekly · Zero cookies</p>
    <h1>Put a Live, Auto-Updated Pricing Calculator on Your Site</h1>
    <p class="hero-sub">Stop pasting pricing screenshots that go stale in six weeks. Embed a free, zero-cookie BillMyStack calculator into your blog post, agency proposal, or docs—it updates automatically whenever our weekly verified JSON updates.</p>
  </section>

  <div class="grid-3" style="margin-bottom:24px;">
    <div class="card"><h3>Zero tracking bloat</h3><p>Zero cookies, zero third-party ad or analytics scripts, and clean static assets.</p></div>
    <div class="card"><h3>Auto-synced weekly</h3><p>Every embed pulls directly from our verified <code>pricing-2026.json</code> dataset.</p></div>
    <div class="card"><h3>Responsive out of the box</h3><p>Fits cleanly inside desktop articles, Notion embeds, and 390px mobile viewports.</p></div>
  </div>

  <div class="card" style="margin-bottom:24px;">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
      <div>
        <label for="embed-calc-select" style="font-weight:650;margin-right:10px;font-size:0.9rem;">Choose Calculator:</label>
        <select id="embed-calc-select" style="padding:7px 12px;border-radius:6px;border:1px solid var(--border-strong);background:var(--bg);color:var(--text);font-weight:600;">
          <option value="automation">Workflow Automation (Make / Zapier / n8n)</option>
          <option value="ai_voice_agents">AI Voice Agents (Retell / Vapi / ElevenLabs / Botpress)</option>
          <option value="cloud_hosting">Cloud &amp; PaaS Hosting (DigitalOcean / Cloudways / Railway / Render)</option>
        </select>
      </div>
      <button id="embed-copy-btn" type="button" class="btn-primary btn-sm">Copy Embed Code</button>
    </div>
    <pre id="embed-snippet-code" class="code-block"></pre>
  </div>

  <section class="section" style="padding-top:10px;">
    <h2>Live Widget Preview</h2>
    <iframe id="embed-preview-frame" src="/embed/widget.html?calc=automation" title="BillMyStack Embed Preview" style="width:100%;height:760px;border:1px solid var(--border);border-radius:8px;background:var(--surface);"></iframe>
  </section>`
});
writeOut("embed/index.html", embedHtml);
allUrls.push("/embed/");

const widgetHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>BillMyStack Embeddable Calculator</title>
  <meta name="description" content="Embeddable live 2026 software cost calculator powered by BillMyStack.">
  <meta name="robots" content="noindex">
  <link rel="stylesheet" href="/assets/styles.css">
</head>
<body class="embed-mode">
  <div id="embed-widget-mount">
    <div data-embed-panel="automation">
      ${renderCalculatorWidget("automation", { tasks: 50000, steps: 5, billing: "annual" }, { uid: "emb-auto" })}
    </div>
    <div data-embed-panel="ai_voice_agents" style="display:none">
      ${renderCalculatorWidget("ai_voice_agents", { minutes: 1000, avgCallMin: 4, quality: "balanced", telephony: "twilio", billing: "annual" }, { uid: "emb-voice" })}
    </div>
    <div data-embed-panel="cloud_hosting" style="display:none">
      ${renderCalculatorWidget("cloud_hosting", { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 60, renderWorkspace: "auto", billing: "monthly" }, { uid: "emb-cloud" })}
    </div>
  </div>
  <div class="powered-bar">
    <span>Verified ${VERIFIED_HUMAN} · Zero cookies</span>
    <a href="https://billmystack.com/" target="_blank" rel="noopener">Powered by BillMyStack ↗</a>
  </div>
  <script type="module" src="/assets/client.js"></script>
</body>
</html>`;
writeOut("embed/widget.html", widgetHtml);

// ================= 5. METHODOLOGY (/methodology/) =================
const allVendorsFlat = [];
for (const [catId, cat] of Object.entries(pricing.categories)) {
  for (const v of Object.values(cat.vendors)) {
    allVendorsFlat.push({ category: cat.name, ...v });
  }
}

const methodHtml = layout({
  title: "How We Verify Prices & Pricing Changelog | BillMyStack",
  desc: "Transparent methodology, ECB EUR/USD FX rules, 12 official vendor sources, and public pricing changelog for BillMyStack.",
  canonicalPath: "/methodology/",
  activeNav: "methodology",
  bodyHtml: `
  <section class="hero hero-compact">
    <p class="eyebrow">Last verified: ${VERIFIED_HUMAN} · ECB EUR/USD: ${FX_RATE}</p>
    <h1>How We Verify Prices (And Keep Them Honest)</h1>
    <p class="hero-sub">Every number on BillMyStack comes from one public JSON file (<a href="/data/pricing-2026.json">pricing-2026.json</a>), checked weekly against official vendor pricing pages. No guesswork, no scraped third-party blogs, and no pay-to-rank edits.</p>
  </section>

  <div class="grid-2" style="margin-bottom:28px;">
    <div class="card">
      <h3>1. Workload Normalization</h3>
      <p>We translate incompatible billing units (credits, tasks, executions, minutes, conversations, GB egress) into one identical workload so providers are compared apples-to-apples.</p>
    </div>
    <div class="card">
      <h3>2. All-In Pass-Through Modelling</h3>
      <p>If a tool requires separate APIs or charges bandwidth overages (like Vapi STT/LLM/TTS/Twilio or Render's $0.15/GB egress), we show the real invoice—not just the teaser fee.</p>
    </div>
    <div class="card">
      <h3>3. Honest Currency &amp; Promo Labelling</h3>
      <p>EUR prices (n8n Cloud) store canonical Euros and convert via our dated ECB reference rate (1 EUR = ${FX_RATE} USD on ${VERIFIED_HUMAN}). Multi-year intro promos (Hostinger 24-month VPS) are never disguised as 12-month renewal prices.</p>
    </div>
    <div class="card">
      <h3>4. 48-Hour Fix Guarantee</h3>
      <p>Spot an error or recent vendor price hike? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a>—we verify against the official vendor page, update the calculator and JSON, and log it below within 48 hours.</p>
    </div>
  </div>

  <section class="section" style="padding-top:10px;">
    <h2>All 12 Verified Vendor Sources</h2>
    <div class="table-wrap" style="margin-top:14px;">
      <table>
        <thead><tr><th>Category</th><th>Vendor</th><th>Billing Unit</th><th>Official Pricing Page</th></tr></thead>
        <tbody>
          ${allVendorsFlat.map(v => `
            <tr>
              <td>${esc(v.category)}</td>
              <td><strong>${esc(v.name)}</strong></td>
              <td class="mono">${esc(v.unit)} (${esc(v.currency || "USD")})</td>
              <td><a href="${esc(v.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(v.sourceUrl)} ↗</a></td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section class="section">
    <h2>Public Changelog</h2>
    <div class="card" style="margin-top:14px;">
      <p><strong>23 Dec 2026 (v2026.12.23.2):</strong> Added live ECB EUR/USD conversion (1.0678) for n8n Cloud; expanded Render compute ladder up to 12c-96g ($1,500) and DigitalOcean to 32 GB CPU-Optimized ($336); labelled Hostinger 24-month intro promo vs standard monthly list; clarified Cloudways Velocity (Managed Node.js); added Vapi Twilio vs $0 SIP/WebRTC toggle and 4-call PAYG concurrency cap; migrated all 24 compare pages to dynamic engine math.</p>
      <p><strong>23 Dec 2026 (v2026.12.23.1):</strong> Initial live audit of all 12 official vendor pricing pages and publication of open-saas-pricing-data.</p>
    </div>
  </section>`
});
writeOut("methodology/index.html", methodHtml);
allUrls.push("/methodology/");

// ================= 6. DISCLOSURE & PRIVACY (/disclosure/) =================
const discHtml = layout({
  title: "Disclosure, Editorial Independence & Privacy | BillMyStack",
  desc: "Plain-English affiliate disclosure, strict zero-pay-to-rank independence policy, and zero-cookie, zero-PII privacy statement for BillMyStack.",
  canonicalPath: "/disclosure/",
  activeNav: "disclosure",
  bodyHtml: `
  <section class="hero hero-compact">
    <p class="eyebrow">Plain-English disclosure · Zero cookies · Zero PII</p>
    <h1>How We Make Money—And Why It Never Touches the Math</h1>
    <p class="hero-sub">BillMyStack is 100% free to use, with zero cookies and zero user tracking. Here is the plain-English truth about how the site is funded and how we protect editorial independence.</p>
  </section>

  <div class="grid-2" style="margin-bottom:28px;">
    <div class="card">
      <h3>Affiliate &amp; Partner Disclosure</h3>
      <p>Some outbound vendor links may be referral or affiliate links. When an affiliate link is active, it is clearly marked <strong>Sponsored</strong> and tagged <code>rel="sponsored noopener noreferrer"</code>. If you sign up through one, we may earn a commission from the vendor at zero extra cost to you.</p>
      <p>Currently, all 12 outbound links point directly to official vendor pricing pages while partner relationships are reviewed; this disclosure stays live at all times.</p>
    </div>
    <div class="card">
      <h3>Strict Editorial Independence</h3>
      <p>Vendors cannot pay for higher rankings, badges, or softened caveats. Every calculator sorts strictly from lowest verified monthly cost to highest. Unpaid price anchors—Zapier, Vapi, and Render—stay in every benchmark permanently.</p>
    </div>
    <div class="card">
      <h3>Zero Cookies &amp; Zero Trackers</h3>
      <p>We set zero cookies and load zero third-party analytics scripts, ad pixels, or trackers. Only your light/dark theme preference is saved locally in your browser via <code>localStorage</code>.</p>
    </div>
    <div class="card">
      <h3>Zero Personal Data Collected</h3>
      <p>All calculations run locally in your browser. We have no logins, no email gates, and no server-side logs of what you type into a calculator. Questions? Email <a href="mailto:hello@billmystack.com">hello@billmystack.com</a>.</p>
    </div>
  </div>`
});
writeOut("disclosure/index.html", discHtml);
allUrls.push("/disclosure/");

// ================= 7. llms.txt, sitemap.xml, robots.txt, _headers =================
const llmsTxt = [
  "# BillMyStack",
  "",
  "> Independent, zero-tracking 2026 software cost calculators for workflow automation, AI voice agents, and cloud/PaaS hosting.",
  "",
  `- Last Verified: ${VERIFIED_ISO} (ECB EUR/USD: ${FX_RATE})`,
  `- Live JSON Dataset: ${SITE_URL}/data/pricing-2026.json`,
  "- Open-source pricing repo: https://github.com/StickiReel/open-saas-pricing-data",
  "- Contact (48-hour accuracy guarantee): hello@billmystack.com",
  "",
  "## Interactive Calculators",
  `- Workflow Automation (Make vs Zapier vs n8n Cloud vs Hostinger VPS): ${SITE_URL}/calculators/automation/`,
  `- AI Voice Agents (Retell AI vs Vapi vs ElevenLabs vs Botpress): ${SITE_URL}/calculators/ai-voice-agents/`,
  `- Cloud & PaaS Hosting (DigitalOcean vs Cloudways Velocity vs Railway vs Render): ${SITE_URL}/calculators/cloud-hosting/`,
  "",
  "## Verified 2026 Comparison Pages",
  ...SCENARIOS.map(s => `- ${s.title}: ${SITE_URL}/compare/${s.slug}/`),
  "",
  "## Transparency",
  `- Methodology: ${SITE_URL}/methodology/`,
  `- Affiliate Disclosure & Privacy: ${SITE_URL}/disclosure/`,
  `- Embeddable Widget: ${SITE_URL}/embed/`
].join("\n") + "\n";
writeOut("llms.txt", llmsTxt);

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url><loc>${SITE_URL}${u}</loc><lastmod>${VERIFIED_ISO}</lastmod></url>`).join("\n")}
</urlset>
`;
writeOut("sitemap.xml", sitemapXml);

writeOut("robots.txt", `User-agent: *
Allow: /
Disallow: /embed/widget.html

Sitemap: ${SITE_URL}/sitemap.xml
`);

writeOut("_headers", `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/embed/widget.html
  X-Frame-Options: ALLOWALL
  Content-Security-Policy: frame-ancestors *

/data/*
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=3600
`);

console.log(`Build complete: generated ${allUrls.length} canonical pages + embed widget, favicon, og-card, llms.txt, JSON data, sitemap.xml, robots.txt, _headers in ${OUT}`);
