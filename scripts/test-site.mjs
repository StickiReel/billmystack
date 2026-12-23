import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  calculateAutomation,
  calculateAiVoice,
  calculateCloudHosting
} from "../src/calculators-engine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "site-output");

const pricing = JSON.parse(fs.readFileSync(path.join(OUT, "data/pricing-2026.json"), "utf8"));
const affiliates = JSON.parse(fs.readFileSync(path.join(OUT, "data/affiliates.json"), "utf8"));

let checks = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  checks++;
}

// 1. Math edge-case tests across all 3 calculators
const autoCases = [
  { tasks: 100, steps: 1, billing: "annual" },
  { tasks: 10000, steps: 5, billing: "annual" },
  { tasks: 50000, steps: 5, billing: "monthly" },
  { tasks: 200000, steps: 10, billing: "annual" },
  { tasks: 1500000, steps: 5, billing: "monthly" }
];
for (const c of autoCases) {
  const out = calculateAutomation(pricing, c);
  ok(out.results.length === 4, "Automation returns 4 vendors");
  for (let i = 0; i < out.results.length; i++) {
    const r = out.results[i];
    ok(Number.isFinite(r.monthlyCost) && r.monthlyCost >= 0, `Automation finite cost: ${r.id}`);
    if (i > 0) ok(r.monthlyCost >= out.results[i - 1].monthlyCost, "Automation sorted ascending");
  }
}

const voiceCases = [
  { minutes: 50, avgCallMin: 2, quality: "budget", billing: "annual" },
  { minutes: 1000, avgCallMin: 4, quality: "balanced", billing: "annual" },
  { minutes: 5000, avgCallMin: 4, quality: "budget", billing: "monthly" },
  { minutes: 10000, avgCallMin: 5, quality: "premium", billing: "annual" }
];
for (const c of voiceCases) {
  const out = calculateAiVoice(pricing, c);
  ok(out.results.length === 4, "AI Voice returns 4 vendors");
  for (let i = 0; i < out.results.length; i++) {
    const r = out.results[i];
    ok(Number.isFinite(r.monthlyCost) && r.monthlyCost >= 0, `AI Voice finite cost: ${r.id}`);
    if (i > 0) ok(r.monthlyCost >= out.results[i - 1].monthlyCost, "AI Voice sorted ascending");
  }
}

const cloudCases = [
  { ramGb: 0.5, vcpu: 0.5, egressGb: 10, activePct: 20 },
  { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 80 },
  { ramGb: 8, vcpu: 4, egressGb: 1500, activePct: 100 },
  { ramGb: 16, vcpu: 8, egressGb: 4500, activePct: 100 }
];
for (const c of cloudCases) {
  const out = calculateCloudHosting(pricing, c);
  ok(out.results.length === 4, "Cloud returns 4 vendors");
  for (let i = 0; i < out.results.length; i++) {
    const r = out.results[i];
    ok(Number.isFinite(r.monthlyCost) && r.monthlyCost >= 0, `Cloud finite cost: ${r.id}`);
    if (i > 0) ok(r.monthlyCost >= out.results[i - 1].monthlyCost, "Cloud sorted ascending");
  }
}

// Verify specific known Dec 2026 numbers & Pass 1 math fixes
const fx = pricing.meta.fxEurToUsd;
ok(Number.isFinite(fx) && fx > 0.8 && fx < 1.5, `Valid dated EUR->USD FX rate expected, got ${fx}`);

const makeVsZap50k = calculateAutomation(pricing, { tasks: 50000, steps: 5, billing: "annual" });
const zap50 = makeVsZap50k.results.find(r => r.id === "zapier");
const make50 = makeVsZap50k.results.find(r => r.id === "make");
const n8n50 = makeVsZap50k.results.find(r => r.id === "n8n_cloud");
const vps50 = makeVsZap50k.results.find(r => r.id === "hostinger_vps");
ok(zap50.monthlyCost === 289, `Zapier 50k annual should be $289, got ${zap50.monthlyCost}`);
ok(make50.monthlyCost === 63.59, `Make 60k credits annual should be $63.59, got ${make50.monthlyCost}`);
const expectedN8nUsd = Math.round(50 * fx * 100) / 100;
ok(n8n50.eurCost === 50 && n8n50.monthlyCost === expectedN8nUsd, `n8n 10k execs annual should be €50 (~${expectedN8nUsd}), got €${n8n50.eurCost} / ${n8n50.monthlyCost}`);
ok(n8n50.breakdown.includes("€50"), "n8n breakdown discloses EUR price");
ok(vps50.monthlyCost === 6.49 && /24-mo/i.test(vps50.breakdown) && /19\.49/.test(vps50.breakdown), "Hostinger VPS discloses 24-month promo and monthly renewal rate");

// Vapi telephony toggle (Twilio vs $0 SIP/WebRTC) & 4 concurrent calls cap
const vapiTwilio = calculateAiVoice(pricing, { minutes: 1000, avgCallMin: 4, quality: "balanced", billing: "annual", telephony: "twilio" }).results.find(r => r.id === "vapi");
const vapiSip = calculateAiVoice(pricing, { minutes: 1000, avgCallMin: 4, quality: "balanced", billing: "annual", telephony: "sip" }).results.find(r => r.id === "vapi");
ok(Math.round((vapiTwilio.monthlyCost - vapiSip.monthlyCost) * 100) / 100 === 12, `Vapi SIP should save $12/1k mins vs Twilio, got diff ${vapiTwilio.monthlyCost - vapiSip.monthlyCost}`);
ok(/4 concurrent calls/i.test(vapiTwilio.breakdown), "Vapi breakdown surfaces 4 concurrent calls PAYG cap");

// High-RAM / high-vCPU Cloud Hosting: Render & DigitalOcean must NOT silently under-bill
const cloud32 = calculateCloudHosting(pricing, { ramGb: 32, vcpu: 8, egressGb: 25, activePct: 100, renderWorkspace: "pro" });
const render32 = cloud32.results.find(r => r.id === "render");
const do32 = cloud32.results.find(r => r.id === "digitalocean");
const cw32 = cloud32.results.find(r => r.id === "cloudways");
ok(render32.monthlyCost === 475, `Render 32GB/8vCPU Pro + 25GB BW should be $475 ($25 + $450), got ${render32.monthlyCost}`);
ok(do32.monthlyCost === 336, `DigitalOcean 32GB/8vCPU should use CPU-Optimized $336, got ${do32.monthlyCost}`);
ok(/Velocity.*Node\.js/i.test(cw32.name), `Cloudways should explicitly state Velocity (Managed Node.js), got ${cw32.name}`);

const renderHobby = calculateCloudHosting(pricing, { ramGb: 2, vcpu: 1, egressGb: 5, activePct: 100, renderWorkspace: "hobby" }).results.find(r => r.id === "render");
ok(renderHobby.monthlyCost === 25, `Render Hobby 1c-2g + 5GB BW should be $25 ($0 workspace), got ${renderHobby.monthlyCost}`);

// Clean public affiliates.json (zero internal MVP notes or commission badges)
const rawAff = fs.readFileSync(path.join(OUT, "data/affiliates.json"), "utf8");
ok(!/partner-ready/i.test(rawAff), "Public affiliates.json must not leak commission badges");
ok(!/utm_campaign=mvp/i.test(rawAff), "Public affiliates.json must not contain utm_campaign=mvp");
ok(!/Replace url values/i.test(rawAff), "Public affiliates.json must not leak internal TODO notes");

// Sync check with open-saas-pricing-data
const openDataPath = "/workspace/open-saas-pricing-data/pricing-2026.json";
if (fs.existsSync(openDataPath)) {
  const bmsRaw = fs.readFileSync(path.join(ROOT, "data/pricing-2026.json"), "utf8");
  const openRaw = fs.readFileSync(openDataPath, "utf8");
  ok(bmsRaw === openRaw, "billmystack and open-saas-pricing-data pricing-2026.json must be byte-identical");
}

// 2. Crawl all generated HTML files
function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const allFiles = walk(OUT);
const htmlFiles = allFiles.filter(f => f.endsWith(".html"));
ok(htmlFiles.length >= 32, `Expected >= 32 HTML pages, found ${htmlFiles.length}`);

const trackerPatterns = [
  /googletagmanager/i, /google-analytics/i, /gtag\(/i, /fbevents/i,
  /hotjar/i, /mixpanel/i, /plausible\.io/i, /document\.cookie/i
];

let internalLinksChecked = 0;
let jsonLdChecked = 0;

for (const file of htmlFiles) {
  const rel = path.relative(OUT, file);
  const html = fs.readFileSync(file, "utf8");

  // Title & meta description
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  ok(titleMatch && titleMatch[1].trim().length > 5, `Missing/short <title> in ${rel}`);
  const descMatch = html.match(/<meta name="description" content="([^"]+)"/i);
  ok(descMatch && descMatch[1].trim().length > 20, `Missing/short meta description in ${rel}`);

  // Zero trackers, zero cookies, zero email/PII forms
  for (const pat of trackerPatterns) {
    ok(!pat.test(html), `Tracker/cookie pattern ${pat} found in ${rel}`);
  }
  ok(!/<form\b/i.test(html), `Unexpected <form> found in ${rel}`);
  ok(!/type="email"/i.test(html), `Unexpected email input found in ${rel}`);

  // ASA affiliate disclosure on calculator & comparison pages
  if (rel.startsWith("calculators/") || rel.startsWith("compare/") || rel === "index.html") {
    ok(/Affiliate &amp; Editorial Disclosure/i.test(html), `Missing ASA affiliate disclosure in ${rel}`);
  }

  // Validate all JSON-LD blocks
  const ldRegex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m;
  const ldTypes = [];
  while ((m = ldRegex.exec(html)) !== null) {
    const parsed = JSON.parse(m[1]);
    ok(parsed["@context"] === "https://schema.org", `Valid schema.org context in ${rel}`);
    ldTypes.push(parsed["@type"]);
    jsonLdChecked++;
  }
  if (rel.startsWith("compare/")) {
    ok(ldTypes.includes("SoftwareApplication"), `Missing SoftwareApplication JSON-LD in ${rel}`);
    ok(ldTypes.includes("FAQPage"), `Missing FAQPage JSON-LD in ${rel}`);
  }

  // Validate every internal href/src link
  const attrRegex = /(?:href|src)="(\/[^"#?]*)/g;
  let am;
  while ((am = attrRegex.exec(html)) !== null) {
    const target = am[1];
    const resolved = target.endsWith("/")
      ? path.join(OUT, target.slice(1), "index.html")
      : path.join(OUT, target.slice(1));
    ok(fs.existsSync(resolved), `Broken internal link ${target} in ${rel} (expected ${resolved})`);
    internalLinksChecked++;
  }
}

// 3. Check required root files
for (const reqFile of ["llms.txt", "sitemap.xml", "robots.txt", "_headers", "data/pricing-2026.json", "data/affiliates.json"]) {
  ok(fs.existsSync(path.join(OUT, reqFile)), `Missing required output file: ${reqFile}`);
}
ok(Object.keys(affiliates.vendors).length === 12, "affiliates.json has all 12 vendors");

// Check client.js has zero document.cookie or trackers
const clientCode = fs.readFileSync(path.join(OUT, "assets/client.js"), "utf8");
for (const pat of trackerPatterns) {
  ok(!pat.test(clientCode), `Tracker/cookie pattern ${pat} found in client.js`);
}


// 4. Phase 2 Overhaul Quality, Accessibility, Copy & Firewall Checks
const bannedClichés = [
  /punch in your numbers/i, /game-changer/i, /supercharge/i,
  /cutting-edge/i, /skyrocket/i, /revolutionize/i, /in today's fast-paced/i
];
const firewallPatterns = [
  /\bricki\b/i, /\bgrok\b/i, /ukcybercheck/i, /\bcyber\s*check\b/i, /\bkevin\b/i
];

for (const file of htmlFiles) {
  const rel = path.relative(OUT, file);
  const html = fs.readFileSync(file, "utf8");
  ok(!/\bundefined\b/.test(html), `Found literal 'undefined' in ${rel}`);
  for (const pat of bannedClichés) {
    ok(!pat.test(html), `Banned cliché ${pat} found in ${rel}`);
  }
  for (const pat of firewallPatterns) {
    ok(!pat.test(html), `Firewall violation ${pat} found in ${rel}`);
  }
  if (rel !== "embed/widget.html") {
    ok(html.includes('class="skip-link"'), `Missing skip-to-content link in ${rel}`);
    ok(html.includes('id="main-content"'), `Missing main landmark id in ${rel}`);
    ok(html.includes('/favicon.svg'), `Missing SVG favicon in ${rel}`);
    ok(html.includes('/og-card.svg'), `Missing OG social card in ${rel}`);
    ok(/<h1[ >]/.test(html), `Missing <h1> in ${rel}`);
  }
  if (rel === "index.html" || rel.startsWith("calculators/") || rel.startsWith("compare/")) {
    ok(html.includes("data-preset="), `Missing 1-click presets in ${rel}`);
    ok(html.includes("data-copy-md"), `Missing Copy Markdown Table button in ${rel}`);
    ok(html.includes('class="math-drawer"'), `Missing expandable math drawer in ${rel}`);
    ok(html.includes('aria-live="polite"'), `Missing aria-live region in ${rel}`);
  }
}
ok(fs.existsSync(path.join(OUT, "favicon.svg")), "Missing favicon.svg");
ok(fs.existsSync(path.join(OUT, "og-card.svg")), "Missing og-card.svg");

console.log(`ALL TESTS PASSED! (${checks} assertions, ${htmlFiles.length} HTML pages, ${jsonLdChecked} JSON-LD blocks, ${internalLinksChecked} internal links verified)`);
