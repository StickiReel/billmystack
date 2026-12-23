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

// Verify specific known Dec 2026 numbers
const makeVsZap50k = calculateAutomation(pricing, { tasks: 50000, steps: 5, billing: "annual" });
const zap50 = makeVsZap50k.results.find(r => r.id === "zapier");
const make50 = makeVsZap50k.results.find(r => r.id === "make");
const n8n50 = makeVsZap50k.results.find(r => r.id === "n8n_cloud");
ok(zap50.monthlyCost === 289, `Zapier 50k annual should be $289, got ${zap50.monthlyCost}`);
ok(make50.monthlyCost === 63.59, `Make 60k credits annual should be $63.59, got ${make50.monthlyCost}`);
ok(n8n50.monthlyCost === 50, `n8n 10k execs annual should be $50, got ${n8n50.monthlyCost}`);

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

console.log(`ALL TESTS PASSED! (${checks} assertions, ${htmlFiles.length} HTML pages, ${jsonLdChecked} JSON-LD blocks, ${internalLinksChecked} internal links verified)`);
