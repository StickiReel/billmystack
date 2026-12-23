// Shared pure pricing engine for BillMyStack (build-time SSG + browser runtime)
// Uses /data/pricing-2026.json as single source of truth.

export function round2(n) {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

export function fmtUsd(n) {
  const v = round2(n);
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: v % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

export function fmtEur(n) {
  const v = round2(n);
  return "€" + v.toLocaleString("en-US", { minimumFractionDigits: v % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

export function getFxEurToUsd(pricing) {
  return Number(pricing?.meta?.fxEurToUsd) || 1.0678;
}

export function calculateAutomation(pricing, params = {}) {
  const tasksPerMonth = Math.max(100, Math.min(2000000, Number(params.tasks) || 50000));
  const stepsPerWorkflow = Math.max(1, Math.min(25, Number(params.steps) || 5));
  const billing = params.billing === "monthly" ? "monthly" : "annual";
  const fx = getFxEurToUsd(pricing);

  const v = pricing.categories.automation.vendors;

  // 1. Zapier: 1 task per successful action step (triggers free)
  const zapierTasks = tasksPerMonth;
  const zapTier = v.zapier.tiers.find(t => t.tasks >= zapierTasks) || v.zapier.tiers[v.zapier.tiers.length - 1];
  let zapCost = zapTier[billing];
  let zapBreakdown = `${zapTier.name} (${billing}): covers up to ${zapTier.tasks.toLocaleString()} tasks/mo (1 user seat).`;
  let zapFormula = `${zapierTasks.toLocaleString()} billable action tasks → ${zapTier.name} = ${fmtUsd(zapCost)}/mo (${billing})`;
  if (zapierTasks > zapTier.tasks) {
    const scale = zapierTasks / zapTier.tasks;
    zapCost = zapTier[billing] * scale;
    zapBreakdown = `Exceeds 2M self-serve cap; estimated proportionally from ${zapTier.name}.`;
    zapFormula = `(${zapierTasks.toLocaleString()} ÷ ${zapTier.tasks.toLocaleString()}) × ${fmtUsd(zapTier[billing])} = ${fmtUsd(zapCost)}/mo`;
  }

  // 2. Make.com: 1 credit per module action INCLUDING trigger.
  const runsPerMonth = Math.ceil(tasksPerMonth / stepsPerWorkflow);
  const makeCredits = Math.ceil(runsPerMonth * (stepsPerWorkflow + 1));
  const makeTier = v.make.tiers.find(t => t.credits >= makeCredits);
  let makeCost = 0;
  let makeBreakdown = "";
  let makeTierName = "";
  let makeFormula = "";
  if (makeTier) {
    makeCost = makeTier[billing];
    makeTierName = makeTier.name;
    makeBreakdown = `${makeCredits.toLocaleString()} credits (${runsPerMonth.toLocaleString()} runs × ${stepsPerWorkflow + 1} modules incl. trigger) → ${makeTier.name} (${billing}).`;
    makeFormula = `${runsPerMonth.toLocaleString()} runs × (${stepsPerWorkflow} actions + 1 trigger) = ${makeCredits.toLocaleString()} credits → ${makeTier.name} = ${fmtUsd(makeCost)}/mo`;
  } else {
    const top = v.make.tiers[v.make.tiers.length - 1];
    const extraBlocks = Math.ceil((makeCredits - top.credits) / 10000);
    const overageRate = billing === "annual" ? v.make.overagePer10kMonthly * (v.make.annualDiscountRatio || 0.84) : v.make.overagePer10kMonthly;
    makeCost = top[billing] + extraBlocks * overageRate;
    makeTierName = `${top.name} + top-up`;
    makeBreakdown = `${makeCredits.toLocaleString()} credits → ${top.name} (${fmtUsd(top[billing])}) + ${extraBlocks} × 10k credit packs.`;
    makeFormula = `${fmtUsd(top[billing])} + (${extraBlocks} × ${fmtUsd(overageRate)}) = ${fmtUsd(makeCost)}/mo`;
  }

  // 3. n8n Cloud: billed in EUR per full workflow execution regardless of step count.
  const n8nExecutions = runsPerMonth;
  const standardTiers = v.n8n_cloud.tiers.filter(t => !t.isCustomFloor);
  const businessTier = v.n8n_cloud.tiers.find(t => t.isCustomFloor) || v.n8n_cloud.tiers[v.n8n_cloud.tiers.length - 1];
  const n8nTier = standardTiers.find(t => t.executions >= n8nExecutions);
  const eurKey = billing === "monthly" ? "monthlyEur" : "annualEur";
  let n8nEur = 0;
  let n8nCost = 0;
  let n8nTierName = "";
  let n8nBreakdown = "";
  let n8nFormula = "";
  if (n8nTier) {
    n8nEur = n8nTier[eurKey];
    n8nCost = round2(n8nEur * fx);
    n8nTierName = n8nTier.name;
    n8nBreakdown = `${n8nExecutions.toLocaleString()} executions (${tasksPerMonth.toLocaleString()} tasks ÷ ${stepsPerWorkflow} steps) → ${n8nTier.name}: ${fmtEur(n8nEur)}/mo (~${fmtUsd(n8nCost)} at ${fx} USD/EUR, ${billing}).`;
    n8nFormula = `${tasksPerMonth.toLocaleString()} ÷ ${stepsPerWorkflow} = ${n8nExecutions.toLocaleString()} execs → ${fmtEur(n8nEur)} × ${fx} FX = ${fmtUsd(n8nCost)}/mo`;
  } else {
    n8nEur = businessTier[eurKey];
    n8nCost = round2(n8nEur * fx);
    n8nTierName = "Business (40k+ execs / Custom)";
    n8nBreakdown = `${n8nExecutions.toLocaleString()} executions exceeds Pro 50k cap → starts at ${businessTier.name}: ${fmtEur(n8nEur)}/mo (~${fmtUsd(n8nCost)} at ${fx} USD/EUR, ${billing}).`;
    n8nFormula = `>50,000 execs → Business floor ${fmtEur(n8nEur)} × ${fx} FX = ${fmtUsd(n8nCost)}/mo`;
  }

  // 4. n8n Self-Hosted on Hostinger KVM VPS (24-month intro promo vs standard monthly)
  const vpsTier = v.hostinger_vps.tiers.find(t => t.maxExecutions >= n8nExecutions) || v.hostinger_vps.tiers[v.hostinger_vps.tiers.length - 1];
  const vpsCost = billing === "annual" ? vpsTier.promo24Mo : vpsTier.monthly;
  const vpsTermLabel = billing === "annual"
    ? `24-mo upfront promo (${fmtUsd(vpsTier.promo24Mo)}/mo; standard monthly list ${fmtUsd(vpsTier.monthly)}/mo)`
    : `standard monthly list (${fmtUsd(vpsTier.monthly)}/mo)`;
  const vpsBreakdown = `${vpsTier.name} — ${vpsTermLabel}: unlimited n8n workflows via Docker (DIY Linux ops required).`;
  const vpsFormula = `${vpsTier.name} (${billing === "annual" ? "24-mo intro promo" : "monthly"}) = ${fmtUsd(vpsCost)}/mo; $0 per-execution fee`;

  const results = [
    {
      id: "hostinger_vps",
      name: v.hostinger_vps.name,
      monthlyCost: round2(vpsCost),
      currency: "USD",
      tierName: billing === "annual" ? `${vpsTier.name} (24-mo promo)` : vpsTier.name,
      breakdown: vpsBreakdown,
      formula: vpsFormula,
      bestFor: v.hostinger_vps.bestFor,
      watchOut: v.hostinger_vps.watchOut,
      isAnchor: false,
      isManaged: false,
      sourceUrl: v.hostinger_vps.sourceUrl
    },
    {
      id: "make",
      name: v.make.name,
      monthlyCost: round2(makeCost),
      currency: "USD",
      tierName: makeTierName,
      breakdown: makeBreakdown,
      formula: makeFormula,
      bestFor: v.make.bestFor,
      watchOut: v.make.watchOut,
      isAnchor: false,
      isManaged: true,
      sourceUrl: v.make.sourceUrl
    },
    {
      id: "n8n_cloud",
      name: v.n8n_cloud.name,
      monthlyCost: round2(n8nCost),
      currency: "EUR",
      eurCost: round2(n8nEur),
      fxRate: fx,
      tierName: n8nTierName,
      breakdown: n8nBreakdown,
      formula: n8nFormula,
      bestFor: v.n8n_cloud.bestFor,
      watchOut: v.n8n_cloud.watchOut,
      isAnchor: false,
      isManaged: true,
      sourceUrl: v.n8n_cloud.sourceUrl
    },
    {
      id: "zapier",
      name: v.zapier.name,
      monthlyCost: round2(zapCost),
      currency: "USD",
      tierName: zapTier.name,
      breakdown: zapBreakdown,
      formula: zapFormula,
      bestFor: v.zapier.bestFor,
      watchOut: v.zapier.watchOut,
      isAnchor: true,
      isManaged: true,
      sourceUrl: v.zapier.sourceUrl
    }
  ];

  results.sort((a, b) => a.monthlyCost - b.monthlyCost);
  const cheapest = results[0];
  const bestManaged = results.find(r => r.isManaged && !r.isAnchor) || results[0];
  const anchor = results.find(r => r.isAnchor);

  for (const r of results) {
    r.isCheapest = r.id === cheapest.id;
    r.isBestValue = r.id === bestManaged.id && r.id !== cheapest.id;
    r.savingsVsAnchor = round2(Math.max(0, anchor.monthlyCost - r.monthlyCost));
  }

  const bestSavings = round2(Math.max(0, anchor.monthlyCost - bestManaged.monthlyCost));
  const diySavings = round2(Math.max(0, anchor.monthlyCost - cheapest.monthlyCost));

  return {
    calculator: "automation",
    params: { tasks: tasksPerMonth, steps: stepsPerWorkflow, billing },
    derived: { runsPerMonth, makeCredits, n8nExecutions, fxEurToUsd: fx },
    results,
    anchorName: "Zapier",
    anchorCost: anchor.monthlyCost,
    headlineSavings: bestSavings > 0
      ? `You save ${fmtUsd(bestSavings)}/mo (${fmtUsd(bestSavings * 12)}/yr) with ${bestManaged.name} vs Zapier — or ${fmtUsd(diySavings)}/mo self-hosting n8n (24-mo VPS promo, DIY ops).`
      : `At ${tasksPerMonth.toLocaleString()} tasks/mo, compare managed ease (${bestManaged.name}) against self-hosted n8n.`
  };
}

export function calculateAiVoice(pricing, params = {}) {
  const minutesPerMonth = Math.max(50, Math.min(200000, Number(params.minutes) || 2000));
  const avgCallMinutes = Math.max(1, Math.min(30, Number(params.avgCallMin) || 4));
  const quality = ["budget", "balanced", "premium"].includes(params.quality) ? params.quality : "balanced";
  const billing = params.billing === "monthly" ? "monthly" : "annual";
  const telephony = params.telephony === "sip" ? "sip" : "twilio";

  const v = pricing.categories.ai_voice_agents.vendors;
  const conversations = Math.ceil(minutesPerMonth / avgCallMinutes);

  // 1. Retell AI
  const retellRate = v.retell.ratesPerMin[quality];
  const retellCost = minutesPerMonth * retellRate;
  const retellBreakdown = `${minutesPerMonth.toLocaleString()} mins × $${retellRate.toFixed(3)}/min (${quality} LLM + voice engine, $0 platform fee, 20 free concurrent calls).`;
  const retellFormula = `${minutesPerMonth.toLocaleString()} mins × $${retellRate.toFixed(3)}/min = ${fmtUsd(retellCost)}/mo (20 concurrent calls incl.)`;

  // 2. Vapi (Price Anchor: hosting + STT + TTS + LLM + optional Twilio vs $0 SIP/WebRTC)
  const vc = v.vapi.componentsPerMin;
  const llmRate = quality === "budget" ? vc.llmBudget : quality === "premium" ? vc.llmPremium : vc.llmBalanced;
  const telRate = telephony === "sip" ? vc.telephonySipWebrtc : vc.telephonyTwilio;
  const telLabel = telephony === "sip" ? "$0.000 Vapi SIP/WebRTC" : `$${telRate.toFixed(3)} Twilio PSTN`;
  const vapiTotalRate = vc.hosting + vc.stt + vc.tts + telRate + llmRate;
  const vapiCost = minutesPerMonth * vapiTotalRate;
  const vapiBreakdown = `${minutesPerMonth.toLocaleString()} mins × $${vapiTotalRate.toFixed(3)}/min ($0.05 Vapi + $0.01 STT + $0.02 TTS + $${llmRate.toFixed(3)} LLM + ${telLabel}). PAYG caps at 4 concurrent calls (Core $29/mo for 10).`;
  const vapiFormula = `${minutesPerMonth.toLocaleString()} × (0.05 + 0.01 + 0.02 + ${llmRate.toFixed(3)} + ${telRate.toFixed(3)}) = ${fmtUsd(vapiCost)}/mo`;

  // 3. ElevenLabs (credits based)
  const creditsPerMin = v.elevenlabs.creditsPerMinute[quality];
  const neededCredits = minutesPerMonth * creditsPerMin;
  const elTier = v.elevenlabs.tiers.find(t => t.credits >= neededCredits);
  let elCost = 0;
  let elTierName = "";
  let elBreakdown = "";
  let elFormula = "";
  if (elTier) {
    elCost = elTier[billing];
    elTierName = elTier.name;
    elBreakdown = `${neededCredits.toLocaleString()} credits (${minutesPerMonth.toLocaleString()} mins × ${creditsPerMin} credits/min) → ${elTier.name} (${billing}).`;
    elFormula = `${minutesPerMonth.toLocaleString()} mins × ${creditsPerMin} credits/min = ${neededCredits.toLocaleString()} credits → ${elTier.name} = ${fmtUsd(elCost)}/mo`;
  } else {
    const top = v.elevenlabs.tiers[v.elevenlabs.tiers.length - 1];
    const extra100k = Math.ceil((neededCredits - top.credits) / 100000);
    elCost = top[billing] + extra100k * v.elevenlabs.overagePer100kCredits;
    elTierName = `${top.name} + overage`;
    elBreakdown = `${neededCredits.toLocaleString()} credits → ${top.name} (${fmtUsd(top[billing])}) + ${extra100k} × 100k credit packs @ ${fmtUsd(v.elevenlabs.overagePer100kCredits)}.`;
    elFormula = `${fmtUsd(top[billing])} + (${extra100k} × ${fmtUsd(v.elevenlabs.overagePer100kCredits)}) = ${fmtUsd(elCost)}/mo`;
  }

  // 4. Botpress (conversations based)
  let bpCost = 0;
  let bpTierName = "";
  let bpBreakdown = "";
  let bpFormula = "";
  if (conversations <= 100) {
    bpCost = 0;
    bpTierName = "Free (100 convos)";
    bpBreakdown = `${conversations.toLocaleString()} sessions (${minutesPerMonth.toLocaleString()} mins ÷ ${avgCallMinutes} min avg) fits inside Free 100 conversations/mo.`;
    bpFormula = `${conversations} convos ≤ 100 free limit = $0/mo`;
  } else {
    const plus = v.botpress.tiers[1];
    const team = v.botpress.tiers[2];
    const plusExtra = Math.max(0, Math.ceil((conversations - plus.convos) / 100) * 100);
    const plusTotal = plus[billing] + plusExtra * plus.extraPerConvo;
    const teamExtra = Math.max(0, Math.ceil((conversations - team.convos) / 100) * 100);
    const teamTotal = team[billing] + teamExtra * team.extraPerConvo;

    if (plusTotal <= teamTotal) {
      bpCost = plusTotal;
      bpTierName = plusExtra > 0 ? `Plus + ${plusExtra} convos` : plus.name;
      bpBreakdown = `${conversations.toLocaleString()} conversations → Plus (${fmtUsd(plus[billing])}, 250 incl.) + ${plusExtra} extra @ $0.65/convo (${billing}).`;
      bpFormula = `${fmtUsd(plus[billing])} + (${plusExtra} × $0.65) = ${fmtUsd(bpCost)}/mo`;
    } else {
      bpCost = teamTotal;
      bpTierName = teamExtra > 0 ? `Team + ${teamExtra} convos` : team.name;
      bpBreakdown = `${conversations.toLocaleString()} conversations → Team (${fmtUsd(team[billing])}, 1,500 incl.) + ${teamExtra} extra @ $0.50/convo (${billing}).`;
      bpFormula = `${fmtUsd(team[billing])} + (${teamExtra} × $0.50) = ${fmtUsd(bpCost)}/mo`;
    }
  }

  const results = [
    {
      id: "retell",
      name: v.retell.name,
      monthlyCost: round2(retellCost),
      currency: "USD",
      tierName: `Pay-as-you-go ($${retellRate.toFixed(3)}/min)`,
      breakdown: retellBreakdown,
      formula: retellFormula,
      bestFor: v.retell.bestFor,
      watchOut: v.retell.watchOut,
      isAnchor: false,
      sourceUrl: v.retell.sourceUrl
    },
    {
      id: "elevenlabs",
      name: v.elevenlabs.name,
      monthlyCost: round2(elCost),
      currency: "USD",
      tierName: elTierName,
      breakdown: elBreakdown,
      formula: elFormula,
      bestFor: v.elevenlabs.bestFor,
      watchOut: v.elevenlabs.watchOut,
      isAnchor: false,
      sourceUrl: v.elevenlabs.sourceUrl
    },
    {
      id: "vapi",
      name: v.vapi.name,
      monthlyCost: round2(vapiCost),
      currency: "USD",
      tierName: `All-in stack ($${vapiTotalRate.toFixed(3)}/min)`,
      breakdown: vapiBreakdown,
      formula: vapiFormula,
      bestFor: v.vapi.bestFor,
      watchOut: v.vapi.watchOut,
      isAnchor: true,
      sourceUrl: v.vapi.sourceUrl
    },
    {
      id: "botpress",
      name: v.botpress.name,
      monthlyCost: round2(bpCost),
      currency: "USD",
      tierName: bpTierName,
      breakdown: bpBreakdown,
      formula: bpFormula,
      bestFor: v.botpress.bestFor,
      watchOut: v.botpress.watchOut,
      isAnchor: false,
      sourceUrl: v.botpress.sourceUrl
    }
  ];

  results.sort((a, b) => a.monthlyCost - b.monthlyCost);
  const cheapest = results[0];
  const bestNonAnchor = results.find(r => !r.isAnchor && r.id !== cheapest.id) || cheapest;
  const anchor = results.find(r => r.isAnchor);

  for (const r of results) {
    r.isCheapest = r.id === cheapest.id;
    r.isBestValue = r.id === "retell" && !r.isCheapest ? true : (r.id === bestNonAnchor.id && cheapest.isAnchor);
    r.savingsVsAnchor = round2(Math.max(0, anchor.monthlyCost - r.monthlyCost));
  }

  const leadSavings = round2(Math.max(0, anchor.monthlyCost - cheapest.monthlyCost));

  return {
    calculator: "ai_voice_agents",
    params: { minutes: minutesPerMonth, avgCallMin: avgCallMinutes, quality, billing, telephony },
    derived: { conversations, neededCredits, retellRate, vapiTotalRate: round2(vapiTotalRate * 1000) / 1000 },
    results,
    anchorName: "Vapi",
    anchorCost: anchor.monthlyCost,
    headlineSavings: leadSavings > 0
      ? `You save ${fmtUsd(leadSavings)}/mo (${fmtUsd(leadSavings * 12)}/yr) with ${cheapest.name} vs Vapi's unbundled stack.`
      : `At ${minutesPerMonth.toLocaleString()} mins/mo, ${cheapest.name} leads on total cost (note Vapi's 4-call PAYG concurrency cap).`,
  };
}

export function calculateCloudHosting(pricing, params = {}) {
  const ramGb = Math.max(0.5, Math.min(32, Number(params.ramGb) || 4));
  const vcpu = Math.max(0.5, Math.min(16, Number(params.vcpu) || 2));
  const egressGb = Math.max(5, Math.min(5000, Number(params.egressGb) || 200));
  const activePct = Math.max(10, Math.min(100, Number(params.activePct) || 100));
  const billing = params.billing === "monthly" ? "monthly" : "annual";
  const renderWorkspace = ["hobby", "pro", "auto"].includes(params.renderWorkspace) ? params.renderWorkspace : "auto";

  const v = pricing.categories.cloud_hosting.vendors;

  // 1. Railway: usage-based per-second billing
  const util = activePct / 100;
  const railRam = ramGb * v.railway.ramPerGbMonth * util;
  const railCpu = vcpu * v.railway.vcpuPerMonth * util;
  const railEgress = egressGb * v.railway.egressPerGb;
  const railRaw = railRam + railCpu + railEgress;
  const railPlan = ramGb > 8 || vcpu > 8 ? "Pro ($20 min)" : "Hobby ($5 min)";
  const railMin = ramGb > 8 || vcpu > 8 ? v.railway.proMin : v.railway.hobbyMin;
  const railCost = Math.max(railMin, railRaw);
  const railBreakdown = `${railPlan}: ${fmtUsd(railRam)} RAM + ${fmtUsd(railCpu)} vCPU (${activePct}% active) + ${fmtUsd(railEgress)} egress (${egressGb} GB @ $0.05/GB).`;
  const railFormula = `max(${fmtUsd(railMin)}, (${ramGb}×$10 + ${vcpu}×$20) × ${activePct}% + ${egressGb}×$0.05) = ${fmtUsd(railCost)}/mo`;

  // 2. DigitalOcean Droplets (Basic up to 16GB/8vCPU; CPU-Optimized 32GB/16vCPU = $336/mo)
  const doTier = v.digitalocean.tiers.find(t => t.ramGb >= ramGb && t.vcpu >= vcpu) || v.digitalocean.tiers[v.digitalocean.tiers.length - 1];
  const doExtraGb = Math.max(0, egressGb - doTier.transferGb);
  const doOverage = doExtraGb * v.digitalocean.egressOveragePerGb;
  const doCost = doTier.monthly + doOverage;
  const doBreakdown = `${doTier.name} (${fmtUsd(doTier.monthly)}/mo, ${doTier.transferGb.toLocaleString()} GB transfer incl.)${doExtraGb > 0 ? ` + ${doExtraGb} GB overage (${fmtUsd(doOverage)})` : ""}.`;
  const doFormula = `${doTier.name} (${fmtUsd(doTier.monthly)})${doExtraGb > 0 ? ` + ${doExtraGb} GB × $0.01` : " + $0 overage"} = ${fmtUsd(doCost)}/mo`;

  // 3. Cloudways Velocity (Managed Node.js — up to 32GB RAM / 8 vCPU per server)
  const cwTier = v.cloudways.tiers.find(t => t.ramGb >= ramGb && t.vcpu >= vcpu) || v.cloudways.tiers[v.cloudways.tiers.length - 1];
  const cwCpuNote = vcpu > cwTier.vcpu ? ` (Note: single Velocity server caps at ${cwTier.vcpu} vCPU)` : "";
  const cwExtraGb = Math.max(0, egressGb - cwTier.transferGb);
  const cwOverage = cwExtraGb * v.cloudways.egressOveragePerGb;
  const cwCost = cwTier.monthly + cwOverage;
  const cwBreakdown = `${cwTier.name} (${fmtUsd(cwTier.monthly)}/mo managed Node.js + 24/7 support, ${cwTier.transferGb.toLocaleString()} GB BW incl.)${cwExtraGb > 0 ? ` + ${cwExtraGb} GB overage` : ""}${cwCpuNote}.`;
  const cwFormula = `${cwTier.name} (${fmtUsd(cwTier.monthly)})${cwExtraGb > 0 ? ` + ${cwExtraGb} GB × $0.02` : " + $0 overage"} = ${fmtUsd(cwCost)}/mo`;

  // 4. Render (Price Anchor — full tier ladder up to 12c-96g + $0.15/GB bandwidth overage)
  // Pick cheapest Render tier meeting BOTH ramGb and vcpu requirements
  const renderEligible = v.render.tiers.filter(t => t.ramGb >= ramGb && t.vcpu >= vcpu);
  const renderTier = renderEligible.length > 0
    ? renderEligible.reduce((best, cur) => (cur.monthly < best.monthly ? cur : best), renderEligible[0])
    : v.render.tiers[v.render.tiers.length - 1];
  const renderCpuNote = vcpu > renderTier.vcpu ? ` (Note: max standard listed tier is ${renderTier.vcpu} vCPU)` : "";
  const usePro = renderWorkspace === "pro" ? true : renderWorkspace === "hobby" ? false : (ramGb >= 2 || egressGb > 50);
  const wsFee = usePro ? v.render.proFee : v.render.hobbyFee;
  const inclBw = usePro ? v.render.proBandwidthGb : v.render.hobbyBandwidthGb;
  const renderExtraGb = Math.max(0, egressGb - inclBw);
  const renderOverage = renderExtraGb * v.render.egressOveragePerGb;
  const renderCost = wsFee + renderTier.monthly + renderOverage;
  const wsLabel = usePro
    ? (renderWorkspace === "auto" ? "Pro ($25, auto for ≥2GB RAM or >50GB egress)" : "Pro ($25)")
    : "Hobby ($0)";
  const renderBreakdown = `${wsLabel} + ${renderTier.name} (${fmtUsd(renderTier.monthly)}) + ${renderExtraGb} GB BW overage @ $0.15/GB (${fmtUsd(renderOverage)})${renderCpuNote}.`;
  const renderFormula = `${fmtUsd(wsFee)} workspace + ${fmtUsd(renderTier.monthly)} (${renderTier.name}) + (${renderExtraGb} GB × $0.15) = ${fmtUsd(renderCost)}/mo`;

  const results = [
    {
      id: "digitalocean",
      name: v.digitalocean.name,
      monthlyCost: round2(doCost),
      currency: "USD",
      tierName: doTier.name,
      breakdown: doBreakdown,
      formula: doFormula,
      bestFor: v.digitalocean.bestFor,
      watchOut: v.digitalocean.watchOut,
      isAnchor: false,
      isManaged: false,
      sourceUrl: v.digitalocean.sourceUrl
    },
    {
      id: "cloudways",
      name: v.cloudways.name,
      monthlyCost: round2(cwCost),
      currency: "USD",
      tierName: cwTier.name,
      breakdown: cwBreakdown,
      formula: cwFormula,
      bestFor: v.cloudways.bestFor,
      watchOut: v.cloudways.watchOut,
      isAnchor: false,
      isManaged: true,
      sourceUrl: v.cloudways.sourceUrl
    },
    {
      id: "railway",
      name: v.railway.name,
      monthlyCost: round2(railCost),
      currency: "USD",
      tierName: railPlan,
      breakdown: railBreakdown,
      formula: railFormula,
      bestFor: v.railway.bestFor,
      watchOut: v.railway.watchOut,
      isAnchor: false,
      isManaged: true,
      sourceUrl: v.railway.sourceUrl
    },
    {
      id: "render",
      name: v.render.name,
      monthlyCost: round2(renderCost),
      currency: "USD",
      tierName: `${usePro ? "Pro" : "Hobby"} + ${renderTier.name}`,
      breakdown: renderBreakdown,
      formula: renderFormula,
      bestFor: v.render.bestFor,
      watchOut: v.render.watchOut,
      isAnchor: true,
      isManaged: true,
      sourceUrl: v.render.sourceUrl
    }
  ];

  results.sort((a, b) => a.monthlyCost - b.monthlyCost);
  const cheapest = results[0];
  const bestManaged = results.find(r => r.isManaged && !r.isAnchor) || results[0];
  const anchor = results.find(r => r.isAnchor);

  for (const r of results) {
    r.isCheapest = r.id === cheapest.id;
    r.isBestValue = r.id === bestManaged.id && r.id !== cheapest.id;
    r.savingsVsAnchor = round2(Math.max(0, anchor.monthlyCost - r.monthlyCost));
  }

  const managedSavings = round2(Math.max(0, anchor.monthlyCost - bestManaged.monthlyCost));
  const diySavings = round2(Math.max(0, anchor.monthlyCost - cheapest.monthlyCost));

  return {
    calculator: "cloud_hosting",
    params: { ramGb, vcpu, egressGb, activePct, billing, renderWorkspace },
    derived: { renderExtraGb, renderOverage: round2(renderOverage) },
    results,
    anchorName: "Render",
    anchorCost: anchor.monthlyCost,
    headlineSavings: managedSavings > 0
      ? `You save ${fmtUsd(managedSavings)}/mo (${fmtUsd(managedSavings * 12)}/yr) on ${bestManaged.name} vs Render — or ${fmtUsd(diySavings)}/mo on ${cheapest.name}.`
      : `At ${ramGb} GB RAM & ${egressGb} GB egress, ${cheapest.name} is lowest cost; watch Render's $0.15/GB bandwidth overage.`
  };
}
