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

export function calculateAutomation(pricing, params = {}) {
  const tasksPerMonth = Math.max(100, Math.min(2000000, Number(params.tasks) || 50000));
  const stepsPerWorkflow = Math.max(1, Math.min(25, Number(params.steps) || 5));
  const billing = params.billing === "monthly" ? "monthly" : "annual";

  const v = pricing.categories.automation.vendors;

  // 1. Zapier: 1 task per successful action step (triggers free)
  const zapierTasks = tasksPerMonth;
  let zapTier = v.zapier.tiers.find(t => t.tasks >= zapierTasks) || v.zapier.tiers[v.zapier.tiers.length - 1];
  let zapCost = zapTier[billing];
  let zapBreakdown = `${zapTier.name} (${billing}): covers up to ${zapTier.tasks.toLocaleString()} tasks/mo.`;
  if (zapierTasks > zapTier.tasks) {
    const scale = zapierTasks / zapTier.tasks;
    zapCost = zapTier[billing] * scale;
    zapBreakdown = `Exceeds 2M self-serve cap; estimated proportionally from ${zapTier.name}.`;
  }

  // 2. Make.com: 1 credit per module action INCLUDING trigger.
  // If a Zap has S action steps, Make has (S + 1) modules per run => credits = tasks * (steps + 1) / steps.
  const runsPerMonth = Math.ceil(tasksPerMonth / stepsPerWorkflow);
  const makeCredits = Math.ceil(runsPerMonth * (stepsPerWorkflow + 1));
  let makeTier = v.make.tiers.find(t => t.credits >= makeCredits);
  let makeCost = 0;
  let makeBreakdown = "";
  let makeTierName = "";
  if (makeTier) {
    makeCost = makeTier[billing];
    makeTierName = makeTier.name;
    makeBreakdown = `${makeCredits.toLocaleString()} credits (${runsPerMonth.toLocaleString()} runs × ${stepsPerWorkflow + 1} modules incl. trigger) → ${makeTier.name} (${billing}).`;
  } else {
    const top = v.make.tiers[v.make.tiers.length - 1];
    const extraBlocks = Math.ceil((makeCredits - top.credits) / 10000);
    const overageRate = billing === "annual" ? v.make.overagePer10kMonthly * 0.84 : v.make.overagePer10kMonthly;
    makeCost = top[billing] + extraBlocks * overageRate;
    makeTierName = `${top.name} + top-up`;
    makeBreakdown = `${makeCredits.toLocaleString()} credits → ${top.name} (${fmtUsd(top[billing])}) + ${extraBlocks} × 10k credit packs.`;
  }

  // 3. n8n Cloud: 1 execution = 1 full workflow run regardless of step count!
  const n8nExecutions = runsPerMonth;
  let n8nTier = v.n8n_cloud.tiers.find(t => t.executions >= n8nExecutions);
  let n8nCost = 0;
  let n8nTierName = "";
  let n8nBreakdown = "";
  if (n8nTier) {
    n8nCost = n8nTier[billing];
    n8nTierName = n8nTier.name;
    n8nBreakdown = `${n8nExecutions.toLocaleString()} workflow executions (${tasksPerMonth.toLocaleString()} tasks ÷ ${stepsPerWorkflow} steps) → ${n8nTier.name} (${billing}).`;
  } else {
    const top = v.n8n_cloud.tiers[v.n8n_cloud.tiers.length - 1];
    n8nCost = top[billing];
    n8nTierName = "Business / Custom";
    n8nBreakdown = `${n8nExecutions.toLocaleString()} executions exceeds standard Pro tiers → starts at ${top.name} (${billing}).`;
  }

  // 4. n8n Self-Hosted on Hostinger KVM VPS (no per-execution fee!)
  let vpsTier = v.hostinger_vps.tiers.find(t => t.maxExecutions >= n8nExecutions) || v.hostinger_vps.tiers[v.hostinger_vps.tiers.length - 1];
  let vpsCost = vpsTier[billing];
  let vpsBreakdown = `${vpsTier.name} (${billing === "annual" ? "annual promo rate" : "standard monthly rate"}): unlimited n8n workflows & executions via Docker.`;

  const results = [
    { id: "hostinger_vps", name: v.hostinger_vps.name, monthlyCost: round2(vpsCost), tierName: vpsTier.name, breakdown: vpsBreakdown, isAnchor: false, isManaged: false, sourceUrl: v.hostinger_vps.sourceUrl },
    { id: "make", name: v.make.name, monthlyCost: round2(makeCost), tierName: makeTierName, breakdown: makeBreakdown, isAnchor: false, isManaged: true, sourceUrl: v.make.sourceUrl },
    { id: "n8n_cloud", name: v.n8n_cloud.name, monthlyCost: round2(n8nCost), tierName: n8nTierName, breakdown: n8nBreakdown, isAnchor: false, isManaged: true, sourceUrl: v.n8n_cloud.sourceUrl },
    { id: "zapier", name: v.zapier.name, monthlyCost: round2(zapCost), tierName: zapTier.name, breakdown: zapBreakdown, isAnchor: true, isManaged: true, sourceUrl: v.zapier.sourceUrl }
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
    derived: { runsPerMonth, makeCredits, n8nExecutions },
    results,
    anchorName: "Zapier",
    anchorCost: anchor.monthlyCost,
    headlineSavings: bestSavings > 0
      ? `You save ${fmtUsd(bestSavings)}/mo (${fmtUsd(bestSavings * 12)}/yr) with ${bestManaged.name} vs Zapier — or ${fmtUsd(diySavings)}/mo self-hosting n8n.`
      : `At ${tasksPerMonth.toLocaleString()} tasks/mo, compare managed ease (${bestManaged.name}) against zero-markup self-hosting.`
  };
}

export function calculateAiVoice(pricing, params = {}) {
  const minutesPerMonth = Math.max(50, Math.min(200000, Number(params.minutes) || 2000));
  const avgCallMinutes = Math.max(1, Math.min(30, Number(params.avgCallMin) || 4));
  const quality = ["budget", "balanced", "premium"].includes(params.quality) ? params.quality : "balanced";
  const billing = params.billing === "monthly" ? "monthly" : "annual";

  const v = pricing.categories.ai_voice_agents.vendors;
  const conversations = Math.ceil(minutesPerMonth / avgCallMinutes);

  // 1. Retell AI
  const retellRate = v.retell.ratesPerMin[quality];
  const retellCost = minutesPerMonth * retellRate;
  const retellBreakdown = `${minutesPerMonth.toLocaleString()} mins × $${retellRate.toFixed(3)}/min (${quality} LLM + voice engine, $0 platform fee, 20 free concurrent calls).`;

  // 2. Vapi (Price Anchor: hosting + STT + TTS + LLM + telephony)
  const vc = v.vapi.componentsPerMin;
  const llmRate = quality === "budget" ? vc.llmBudget : quality === "premium" ? vc.llmPremium : vc.llmBalanced;
  const vapiTotalRate = vc.hosting + vc.stt + vc.tts + vc.telephony + llmRate;
  const vapiCost = minutesPerMonth * vapiTotalRate;
  const vapiBreakdown = `${minutesPerMonth.toLocaleString()} mins × $${vapiTotalRate.toFixed(3)}/min ($0.05 Vapi + $0.01 STT + $0.02 TTS + $${llmRate.toFixed(3)} LLM + $0.012 SIP/Twilio).`;

  // 3. ElevenLabs (credits based)
  const creditsPerMin = v.elevenlabs.creditsPerMinute[quality];
  const neededCredits = minutesPerMonth * creditsPerMin;
  let elTier = v.elevenlabs.tiers.find(t => t.credits >= neededCredits);
  let elCost = 0;
  let elTierName = "";
  let elBreakdown = "";
  if (elTier) {
    elCost = elTier[billing];
    elTierName = elTier.name;
    elBreakdown = `${neededCredits.toLocaleString()} credits (${minutesPerMonth.toLocaleString()} mins × ${creditsPerMin} credits/min) → ${elTier.name} (${billing}).`;
  } else {
    const top = v.elevenlabs.tiers[v.elevenlabs.tiers.length - 1];
    const extra100k = Math.ceil((neededCredits - top.credits) / 100000);
    elCost = top[billing] + extra100k * v.elevenlabs.overagePer100kCredits;
    elTierName = `${top.name} + overage`;
    elBreakdown = `${neededCredits.toLocaleString()} credits → ${top.name} (${fmtUsd(top[billing])}) + ${extra100k} × 100k credit packs.`;
  }

  // 4. Botpress (conversations based)
  let bpCost = 0;
  let bpTierName = "";
  let bpBreakdown = "";
  if (conversations <= 100) {
    bpCost = 0;
    bpTierName = "Free (100 convos)";
    bpBreakdown = `${conversations.toLocaleString()} sessions (${minutesPerMonth.toLocaleString()} mins ÷ ${avgCallMinutes} min avg) fits inside Free 100 conversations/mo.`;
  } else {
    // Compare Plus + overages vs Team + overages, pick cheaper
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
    } else {
      bpCost = teamTotal;
      bpTierName = teamExtra > 0 ? `Team + ${teamExtra} convos` : team.name;
      bpBreakdown = `${conversations.toLocaleString()} conversations → Team (${fmtUsd(team[billing])}, 1,500 incl.) + ${teamExtra} extra @ $0.50/convo (${billing}).`;
    }
  }

  const results = [
    { id: "retell", name: v.retell.name, monthlyCost: round2(retellCost), tierName: `Pay-as-you-go ($${retellRate.toFixed(3)}/min)`, breakdown: retellBreakdown, isAnchor: false, sourceUrl: v.retell.sourceUrl },
    { id: "elevenlabs", name: v.elevenlabs.name, monthlyCost: round2(elCost), tierName: elTierName, breakdown: elBreakdown, isAnchor: false, sourceUrl: v.elevenlabs.sourceUrl },
    { id: "vapi", name: v.vapi.name, monthlyCost: round2(vapiCost), tierName: `All-in stack ($${vapiTotalRate.toFixed(3)}/min)`, breakdown: vapiBreakdown, isAnchor: true, sourceUrl: v.vapi.sourceUrl },
    { id: "botpress", name: v.botpress.name, monthlyCost: round2(bpCost), tierName: bpTierName, breakdown: bpBreakdown, isAnchor: false, sourceUrl: v.botpress.sourceUrl }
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
    params: { minutes: minutesPerMonth, avgCallMin: avgCallMinutes, quality, billing },
    derived: { conversations, neededCredits, retellRate, vapiTotalRate: round2(vapiTotalRate * 1000) / 1000 },
    results,
    anchorName: "Vapi",
    anchorCost: anchor.monthlyCost,
    headlineSavings: leadSavings > 0
      ? `You save ${fmtUsd(leadSavings)}/mo (${fmtUsd(leadSavings * 12)}/yr) with ${cheapest.name} vs Vapi's unbundled stack.`
      : `At ${minutesPerMonth.toLocaleString()} mins/mo, ${cheapest.name} leads on total cost (watch Vapi's separate STT/TTS/LLM pass-through bills).`
  };
}

export function calculateCloudHosting(pricing, params = {}) {
  const ramGb = Math.max(0.5, Math.min(32, Number(params.ramGb) || 4));
  const vcpu = Math.max(0.5, Math.min(16, Number(params.vcpu) || 2));
  const egressGb = Math.max(5, Math.min(5000, Number(params.egressGb) || 200));
  const activePct = Math.max(10, Math.min(100, Number(params.activePct) || 100));
  const billing = params.billing === "monthly" ? "monthly" : "annual";

  const v = pricing.categories.cloud_hosting.vendors;

  // 1. Railway: usage-based! Active utilization reduces RAM/vCPU bill cleanly.
  const util = activePct / 100;
  const railRam = ramGb * v.railway.ramPerGbMonth * util;
  const railCpu = vcpu * v.railway.vcpuPerMonth * util;
  const railEgress = egressGb * v.railway.egressPerGb;
  const railRaw = railRam + railCpu + railEgress;
  const railPlan = ramGb > 8 || vcpu > 8 ? "Pro ($20 min)" : "Hobby ($5 min)";
  const railMin = ramGb > 8 || vcpu > 8 ? v.railway.proMin : v.railway.hobbyMin;
  const railCost = Math.max(railMin, railRaw);
  const railBreakdown = `${railPlan}: ${fmtUsd(railRam)} RAM + ${fmtUsd(railCpu)} vCPU (${activePct}% active) + ${fmtUsd(railEgress)} egress (${egressGb} GB @ $0.05/GB).`;

  // 2. DigitalOcean Basic Droplet
  const doTier = v.digitalocean.tiers.find(t => t.ramGb >= ramGb && t.vcpu >= vcpu) || v.digitalocean.tiers[v.digitalocean.tiers.length - 1];
  const doExtraGb = Math.max(0, egressGb - doTier.transferGb);
  const doOverage = doExtraGb * v.digitalocean.egressOveragePerGb;
  const doCost = doTier.monthly + doOverage;
  const doBreakdown = `${doTier.name} (${fmtUsd(doTier.monthly)}/mo, ${doTier.transferGb.toLocaleString()} GB transfer incl.)${doExtraGb > 0 ? ` + ${doExtraGb} GB overage (${fmtUsd(doOverage)})` : ""}.`;

  // 3. Cloudways Managed
  const cwTier = v.cloudways.tiers.find(t => t.ramGb >= ramGb && t.vcpu >= vcpu) || v.cloudways.tiers[v.cloudways.tiers.length - 1];
  const cwExtraGb = Math.max(0, egressGb - cwTier.transferGb);
  const cwOverage = cwExtraGb * v.cloudways.egressOveragePerGb;
  const cwCost = cwTier.monthly + cwOverage;
  const cwBreakdown = `${cwTier.name} (${fmtUsd(cwTier.monthly)}/mo managed + 24/7 support, ${cwTier.transferGb.toLocaleString()} GB BW incl.)${cwExtraGb > 0 ? ` + ${cwExtraGb} GB overage` : ""}.`;

  // 4. Render (Price Anchor — Aug 2026 workspace + instance + $0.15/GB bandwidth overage)
  const renderTier = v.render.tiers.find(t => t.ramGb >= ramGb && t.vcpu >= vcpu) || v.render.tiers[v.render.tiers.length - 1];
  const usePro = ramGb >= 2 || egressGb > 50;
  const wsFee = usePro ? v.render.proFee : v.render.hobbyFee;
  const inclBw = usePro ? v.render.proBandwidthGb : v.render.hobbyBandwidthGb;
  const renderExtraGb = Math.max(0, egressGb - inclBw);
  const renderOverage = renderExtraGb * v.render.egressOveragePerGb;
  const renderCost = wsFee + renderTier.monthly + renderOverage;
  const renderBreakdown = `${usePro ? "Pro ($25)" : "Hobby ($0)"} + ${renderTier.name} (${fmtUsd(renderTier.monthly)}) + ${renderExtraGb} GB BW overage @ $0.15/GB (${fmtUsd(renderOverage)}).`;

  const results = [
    { id: "digitalocean", name: v.digitalocean.name, monthlyCost: round2(doCost), tierName: doTier.name, breakdown: doBreakdown, isAnchor: false, isManaged: false, sourceUrl: v.digitalocean.sourceUrl },
    { id: "cloudways", name: v.cloudways.name, monthlyCost: round2(cwCost), tierName: cwTier.name, breakdown: cwBreakdown, isAnchor: false, isManaged: true, sourceUrl: v.cloudways.sourceUrl },
    { id: "railway", name: v.railway.name, monthlyCost: round2(railCost), tierName: railPlan, breakdown: railBreakdown, isAnchor: false, isManaged: true, sourceUrl: v.railway.sourceUrl },
    { id: "render", name: v.render.name, monthlyCost: round2(renderCost), tierName: `${usePro ? "Pro" : "Hobby"} + ${renderTier.name}`, breakdown: renderBreakdown, isAnchor: true, isManaged: true, sourceUrl: v.render.sourceUrl }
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
    params: { ramGb, vcpu, egressGb, activePct, billing },
    derived: { renderExtraGb, renderOverage: round2(renderOverage) },
    results,
    anchorName: "Render",
    anchorCost: anchor.monthlyCost,
    headlineSavings: managedSavings > 0
      ? `You save ${fmtUsd(managedSavings)}/mo (${fmtUsd(managedSavings * 12)}/yr) on ${bestManaged.name} vs Render — or ${fmtUsd(diySavings)}/mo on ${cheapest.name}.`
      : `At ${ramGb} GB RAM & ${egressGb} GB egress, ${cheapest.name} is lowest cost; watch Render's $0.15/GB bandwidth overage.`
  };
}
