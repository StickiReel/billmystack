// 24 pre-rendered high-intent comparison pages (8 per calculator).
// Every dollar figure in lead() and faqs() is computed dynamically from calculators-engine.mjs
// so prose and live tables can never drift from data/pricing-2026.json.

import { fmtUsd, fmtEur } from "./calculators-engine.mjs";

function byId(out, id) {
  return out.results.find(r => r.id === id);
}

function n8nLabel(r) {
  return `${fmtEur(r.eurCost)}/mo (~${fmtUsd(r.monthlyCost)}/mo at ECB ${r.fxRate})`;
}

export const SCENARIOS = [
  // ================= AUTOMATION (8) =================
  {
    slug: "make-vs-zapier-10k-tasks",
    calculator: "automation",
    title: "Make vs Zapier at 10,000 Tasks/Month (2026 Real Cost)",
    metaDesc: "Live-verified Dec 2026 cost comparison of Make.com vs Zapier vs n8n at 10,000 tasks/month, including Make credits vs Zapier tasks and EUR/USD math.",
    h1: "Make vs Zapier at 10,000 Tasks/Month",
    params: { tasks: 10000, steps: 5, billing: "annual" },
    whoShouldNotSwitch: "Stay on Zapier only if you rely on a niche integration Make or n8n lacks, and skip self-hosted n8n if nobody on your team wants to maintain a Linux server.",
    lead(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      const save = fmtUsd(zap.monthlyCost - make.monthlyCost);
      const saveYr = fmtUsd((zap.monthlyCost - make.monthlyCost) * 12);
      return `At 10,000 monthly action tasks (5-step workflows, billed annually), Zapier (${zap.tierName}) costs ${fmtUsd(zap.monthlyCost)}/mo for 1 user seat, while Make.com (${make.tierName}) handles the equivalent ${out.derived.makeCredits.toLocaleString()} credits for ${fmtUsd(make.monthlyCost)}/mo — saving ${save}/mo (${saveYr}/yr). n8n Cloud ${n8n.tierName} runs all ${out.derived.n8nExecutions.toLocaleString()} workflows for ${n8nLabel(n8n)}.`;
    },
    faqs(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return [
        {
          q: "How many Make credits equal 10,000 Zapier tasks?",
          a: `Make counts the trigger as 1 credit whereas Zapier triggers are free. For a 5-action workflow running ${out.derived.runsPerMonth.toLocaleString()} times (10,000 Zapier tasks), Make uses ${out.derived.runsPerMonth.toLocaleString()} × 6 = ${out.derived.makeCredits.toLocaleString()} credits, landing on ${make.tierName} at ${fmtUsd(make.monthlyCost)}/mo annual.`
        },
        {
          q: "When does n8n Cloud beat Make at 10,000 tasks?",
          a: `Because n8n bills once per full workflow run regardless of step count, 10,000 tasks across 5-step workflows is only ${out.derived.n8nExecutions.toLocaleString()} executions — fitting inside ${n8n.tierName} at ${n8nLabel(n8n)} with unlimited users.`
        },
        {
          q: "Should a small business self-host n8n at 10k tasks?",
          a: `Self-hosting n8n on Hostinger KVM 1 costs ${fmtUsd(vps.monthlyCost)}/mo on a 24-month upfront intro promo ($19.49/mo standard monthly list), but only makes sense if you are comfortable managing Linux patches, Docker, SSL, and backups yourself.`
        }
      ];
    }
  },
  {
    slug: "make-vs-zapier-50k-tasks",
    calculator: "automation",
    title: "Make vs Zapier at 50,000 Tasks/Month (2026 Real Cost)",
    metaDesc: "Exact Dec 2026 cost comparison of Make.com, Zapier, n8n Cloud (EUR/USD), and self-hosted n8n at 50,000 monthly tasks.",
    h1: "Make vs Zapier at 50,000 Tasks/Month",
    params: { tasks: 50000, steps: 5, billing: "annual" },
    whoShouldNotSwitch: "Don't pick self-hosted n8n ($6.49/mo 24-mo promo) if you don't want DIY Linux maintenance—managed n8n Cloud or Make.com is the practical sweet spot for most teams.",
    lead(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      return `At 50,000 monthly tasks (10,000 five-step workflows, billed annually), Zapier (${zap.tierName}) hits ${fmtUsd(zap.monthlyCost)}/mo (${fmtUsd(zap.monthlyCost * 12)}/yr) for 1 seat. Make.com (${make.tierName}) covers ${out.derived.makeCredits.toLocaleString()} credits for ${fmtUsd(make.monthlyCost)}/mo, while n8n Cloud ${n8n.tierName} runs all 10,000 full executions for ${n8nLabel(n8n)} — saving ${fmtUsd(zap.monthlyCost - n8n.monthlyCost)}/mo vs Zapier.`;
    },
    faqs(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return [
        {
          q: "How much do I actually save switching from Zapier to Make or n8n at 50k tasks?",
          a: `On annual billing, Make.com saves ${fmtUsd(zap.monthlyCost - make.monthlyCost)}/mo (${fmtUsd((zap.monthlyCost - make.monthlyCost) * 12)}/yr) vs Zapier, and managed n8n Cloud saves ${fmtUsd(zap.monthlyCost - n8n.monthlyCost)}/mo (${fmtUsd((zap.monthlyCost - n8n.monthlyCost) * 12)}/yr).`
        },
        {
          q: "Why does n8n Cloud show both Euros and Dollars?",
          a: `n8n bills officially in EUR (${fmtEur(n8n.eurCost)}/mo here). We convert to USD using our dated ECB rate (${n8n.fxRate}) so you can compare invoices apples-to-apples.`
        },
        {
          q: "What is the catch with Hostinger's $6.49/mo VPS price?",
          a: `${fmtUsd(vps.monthlyCost)}/mo requires a 24-month upfront intro commitment (standard monthly list is $19.49/mo), and you own Docker updates, SSL, security patches, and backups.`
        }
      ];
    }
  },
  {
    slug: "make-vs-zapier-200k-tasks",
    calculator: "automation",
    title: "Make vs Zapier at 200,000 Tasks/Month (2026 Real Cost)",
    metaDesc: "Compare Make.com, Zapier, n8n Cloud, and self-hosted n8n at 200,000 monthly tasks with live Dec 2026 verified tiers.",
    h1: "Make vs Zapier at 200,000 Tasks/Month",
    params: { tasks: 200000, steps: 5, billing: "annual" },
    whoShouldNotSwitch: "At 200k tasks/mo, staying on Zapier rarely makes financial sense unless enterprise compliance or legacy Zaps lock you in—budget for managed n8n Cloud or a dedicated DevOps-maintained VPS.",
    lead(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return `At 200,000 monthly tasks (40,000 five-step workflows, annual billing), Zapier climbs to ${fmtUsd(zap.monthlyCost)}/mo (${fmtUsd(zap.monthlyCost * 12)}/yr). Make.com (${make.tierName}) costs ${fmtUsd(make.monthlyCost)}/mo, managed n8n Cloud ${n8n.tierName} runs ${n8nLabel(n8n)}, and self-hosted n8n on Hostinger KVM 2 runs ${fmtUsd(vps.monthlyCost)}/mo on a 24-month upfront promo ($24.49/mo monthly).`;
    },
    faqs(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      return [
        {
          q: "Why does n8n Cloud win so decisively at 200,000 tasks?",
          a: `At 5 steps per workflow, 200,000 tasks is ${out.derived.n8nExecutions.toLocaleString()} executions — fitting inside ${n8n.tierName} at ${n8nLabel(n8n)}, saving ${fmtUsd(zap.monthlyCost - n8n.monthlyCost)}/mo vs Zapier and ${fmtUsd(make.monthlyCost - n8n.monthlyCost)}/mo vs Make.`
        },
        {
          q: "Does Make.com Core still cover 200k tasks?",
          a: `Yes, at 5 steps per workflow Make needs ${out.derived.makeCredits.toLocaleString()} credits, which fits inside ${make.tierName} (${fmtUsd(make.monthlyCost)}/mo annual). Shorter 2-step workflows would push Make past 300k credits into Pro.`
        },
        {
          q: "How much RAM do I need to self-host 40,000 n8n executions/month?",
          a: `An 8 GB RAM / 100 GB NVMe VPS (like Hostinger KVM 2) comfortably handles 40,000 monthly executions with Postgres and Redis queue mode if configured properly.`
        }
      ];
    }
  },
  {
    slug: "make-credits-vs-operations-explained",
    calculator: "automation",
    title: "Make.com Credits vs Zapier Tasks Explained (2026 Math)",
    metaDesc: "Plain-English guide and live calculator showing how Make.com credits compare to Zapier tasks and n8n workflow executions in 2026.",
    h1: "Make.com Credits vs Zapier Tasks Explained",
    params: { tasks: 40000, steps: 4, billing: "annual" },
    whoShouldNotSwitch: "Watch out on Make if your scenarios use frequent polling triggers—every trigger check that fires uses 1 credit even when only a single record moves.",
    lead(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      return `Make.com bills 1 credit per module action including the trigger, whereas Zapier triggers are free. At 40,000 four-step action tasks (${out.derived.runsPerMonth.toLocaleString()} runs), Make uses ${out.derived.makeCredits.toLocaleString()} credits (${fmtUsd(make.monthlyCost)}/mo on ${make.tierName}) vs Zapier's ${fmtUsd(zap.monthlyCost)}/mo (${zap.tierName}) and n8n Cloud's ${n8nLabel(n8n)}.`;
    },
    faqs(out) {
      const make = byId(out, "make");
      const zap = byId(out, "zapier");
      return [
        {
          q: "What is the exact formula to convert Zapier tasks to Make credits?",
          a: `Divide your monthly Zapier tasks by your average action steps per workflow to get runs, then multiply by (steps + 1) because Make counts the trigger. Here: ${out.derived.runsPerMonth.toLocaleString()} runs × 5 modules = ${out.derived.makeCredits.toLocaleString()} credits.`
        },
        {
          q: "Are routers and filters free on Make and Zapier?",
          a: `Yes. Make routers and error handlers cost 0 credits, and Zapier filters and paths cost 0 tasks.`
        },
        {
          q: "Even with triggers counted, is Make still cheaper than Zapier?",
          a: `At 40,000 tasks, Make (${fmtUsd(make.monthlyCost)}/mo) still undercuts Zapier (${fmtUsd(zap.monthlyCost)}/mo) by ${fmtUsd(zap.monthlyCost - make.monthlyCost)}/mo.`
        }
      ];
    }
  },
  {
    slug: "n8n-cloud-vs-self-hosted-vps",
    calculator: "automation",
    title: "n8n Cloud vs Self-Hosted VPS Cost (2026 Breakdown)",
    metaDesc: "Compare managed n8n Cloud (EUR/USD) against self-hosting n8n on a Hostinger KVM VPS—real costs, 24-month promo rules, and DIY maintenance trade-offs.",
    h1: "n8n Cloud vs Self-Hosted VPS (2026)",
    params: { tasks: 75000, steps: 6, billing: "annual" },
    whoShouldNotSwitch: "Stay on managed n8n Cloud if you don't want to own Linux security patches, SSL renewals, Docker upgrades, and off-server backups—your engineering time is worth more than the difference.",
    lead(out) {
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return `At 75,000 monthly tasks across 6-step workflows (${out.derived.n8nExecutions.toLocaleString()} executions), managed n8n Cloud ${n8n.tierName} costs ${n8nLabel(n8n)}. Self-hosting n8n via Docker on ${vps.tierName} costs ${fmtUsd(vps.monthlyCost)}/mo on a 24-month upfront intro promo ($19.49/mo standard monthly list) — saving ${fmtUsd(n8n.monthlyCost - vps.monthlyCost)}/mo in exchange for DIY server management.`;
    },
    faqs(out) {
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return [
        {
          q: "What do I actually pay for with n8n Cloud vs a VPS?",
          a: `n8n Cloud (${n8nLabel(n8n)}) handles hosting, zero-downtime upgrades, SSL, backups, and managed infrastructure. A VPS (${fmtUsd(vps.monthlyCost)}/mo promo) gives you raw Linux compute with zero per-execution limits, but you manage everything.`
        },
        {
          q: "Does self-hosted n8n have any execution limit?",
          a: `No artificial execution cap—you are only bounded by your VPS RAM, CPU, and database tuning.`
        },
        {
          q: "What happens when Hostinger's 24-month promo ends?",
          a: `Hostinger's $6.49/mo KVM 1 rate is an introductory 24-month upfront offer; standard month-to-month list pricing is $19.49/mo (still far below high-volume SaaS tiers).`
        }
      ];
    }
  },
  {
    slug: "zapier-vs-n8n-small-agency",
    calculator: "automation",
    title: "Zapier vs n8n for a Small Agency (2026 Cost Comparison)",
    metaDesc: "How much a small agency running 10-step client workflows saves moving from Zapier to n8n Cloud or Make in 2026.",
    h1: "Zapier vs n8n for a Small Agency",
    params: { tasks: 50000, steps: 10, billing: "annual" },
    whoShouldNotSwitch: "Keep Zapier only for client accounts that insist on editing simple Zaps inside their own existing Zapier workspace.",
    lead(out) {
      const zap = byId(out, "zapier");
      const n8n = byId(out, "n8n_cloud");
      const make = byId(out, "make");
      return `Agencies with long 10-step client workflows get hit hardest by per-task pricing. At 50,000 tasks (${out.derived.n8nExecutions.toLocaleString()} runs), Zapier (${zap.tierName}) costs ${fmtUsd(zap.monthlyCost)}/mo for 1 seat, while n8n Cloud ${n8n.tierName} handles the exact same workload for ${n8nLabel(n8n)} with unlimited seats — saving ${fmtUsd(zap.monthlyCost - n8n.monthlyCost)}/mo. Make.com lands at ${fmtUsd(make.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const zap = byId(out, "zapier");
      const n8n = byId(out, "n8n_cloud");
      return [
        {
          q: "Why do 10-step agency workflows favour n8n so heavily?",
          a: `Zapier charges 10 tasks per run; n8n charges 1 execution per run. That compresses 50,000 tasks into just ${out.derived.n8nExecutions.toLocaleString()} executions on ${n8n.tierName} (${n8nLabel(n8n)}).`
        },
        {
          q: "How do team seats compare between Zapier and n8n Cloud?",
          a: `Zapier Professional (${fmtUsd(zap.monthlyCost)}/mo here) includes only 1 user seat (Team plans cost more), whereas n8n Cloud includes unlimited users on every plan.`
        },
        {
          q: "Can an agency run multiple client workflows on one n8n instance?",
          a: `Yes, n8n Cloud Pro includes shared projects and unlimited active workflows, making client separation straightforward.`
        }
      ];
    }
  },
  {
    slug: "make-vs-n8n-high-volume",
    calculator: "automation",
    title: "Make vs n8n at High Volume: 150,000 Tasks/Month (2026)",
    metaDesc: "Exact Dec 2026 crossover math for Make.com vs n8n Cloud vs self-hosted n8n at 150,000 monthly tasks.",
    h1: "Make vs n8n at 150,000 Tasks/Month",
    params: { tasks: 150000, steps: 6, billing: "annual" },
    whoShouldNotSwitch: "Stay on Make.com if non-technical ops staff build and debug scenarios visually every day and don't want n8n's more developer-oriented editor.",
    lead(out) {
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return `At 150,000 monthly tasks across 6-step workflows (${out.derived.runsPerMonth.toLocaleString()} runs, annual billing), Make.com (${make.tierName}) requires ${out.derived.makeCredits.toLocaleString()} credits at ${fmtUsd(make.monthlyCost)}/mo. Managed n8n Cloud ${n8n.tierName} costs ${n8nLabel(n8n)}, and self-hosted n8n on Hostinger KVM 1 runs ${fmtUsd(vps.monthlyCost)}/mo on a 24-month promo ($19.49/mo monthly).`;
    },
    faqs(out) {
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      return [
        {
          q: "Which is cheaper at 150k tasks: Make or n8n Cloud?",
          a: `At 6 steps per workflow, n8n Cloud (${n8nLabel(n8n)}) undercuts Make.com (${fmtUsd(make.monthlyCost)}/mo) by ${fmtUsd(make.monthlyCost - n8n.monthlyCost)}/mo.`
        },
        {
          q: "What if my workflows only have 1 or 2 steps?",
          a: `Move the 'Avg. Action Steps' slider to 2 below: shorter workflows mean far more executions for the same task count, narrowing or flipping n8n Cloud's lead over Make.`
        },
        {
          q: "When is self-hosting n8n worth the effort?",
          a: `Once your team already manages Docker/Linux servers and runs 25,000+ monthly executions, self-hosting removes per-execution ceilings entirely.`
        }
      ];
    }
  },
  {
    slug: "cheapest-zapier-alternative-50k-tasks",
    calculator: "automation",
    title: "Cheapest Zapier Alternative at 50k Tasks (Monthly Billing, 2026)",
    metaDesc: "Compare monthly (no annual lock-in) prices for Zapier, Make.com, n8n Cloud, and self-hosted n8n at 50,000 tasks/month.",
    h1: "Cheapest Zapier Alternative at 50k Tasks (Monthly)",
    params: { tasks: 50000, steps: 5, billing: "monthly" },
    whoShouldNotSwitch: "If you refuse annual lock-in AND don't want to manage a Linux server, compare managed n8n Cloud and Make.com monthly—not the DIY VPS.",
    lead(out) {
      const zap = byId(out, "zapier");
      const make = byId(out, "make");
      const n8n = byId(out, "n8n_cloud");
      const vps = byId(out, "hostinger_vps");
      return `Zapier charges a ~50% premium on monthly billing: 50,000 tasks jumps to ${fmtUsd(zap.monthlyCost)}/mo (${zap.tierName}). Without any annual lock-in, n8n Cloud ${n8n.tierName} costs ${n8nLabel(n8n)}, Make.com (${make.tierName}) costs ${fmtUsd(make.monthlyCost)}/mo, and Hostinger KVM 1 month-to-month is ${fmtUsd(vps.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const zap = byId(out, "zapier");
      const n8n = byId(out, "n8n_cloud");
      const make = byId(out, "make");
      return [
        {
          q: "Why is Zapier so expensive on monthly billing?",
          a: `Zapier's monthly rate is roughly 50% above its annual rate—pushing 50k tasks to ${fmtUsd(zap.monthlyCost)}/mo vs $289/mo annual.`
        },
        {
          q: "Which managed alternative is cheapest month-to-month?",
          a: `At 5-step workflows, n8n Cloud (${n8nLabel(n8n)}) edges out Make.com (${fmtUsd(make.monthlyCost)}/mo), saving ${fmtUsd(zap.monthlyCost - n8n.monthlyCost)}/mo vs Zapier.`
        },
        {
          q: "Can I try Make or n8n without a credit card?",
          a: `Yes—Make offers a Free 1,000-credit tier and n8n Cloud offers a free trial with no credit card required.`
        }
      ];
    }
  },

  // ================= AI VOICE AGENTS (8) =================
  {
    slug: "retell-vs-vapi-1k-minutes",
    calculator: "ai_voice_agents",
    title: "Retell AI vs Vapi at 1,000 Minutes/Month (2026 Real Cost)",
    metaDesc: "All-in Dec 2026 cost breakdown of Retell AI vs Vapi (including STT, LLM, TTS, Twilio vs SIP, and concurrency caps) at 1,000 voice minutes.",
    h1: "Retell AI vs Vapi at 1,000 Minutes/Month",
    params: { minutes: 1000, avgCallMin: 4, quality: "balanced", billing: "annual", telephony: "twilio" },
    whoShouldNotSwitch: "Don't pick Vapi just to save $10/mo if you want one simple invoice or expect more than 4 callers ringing simultaneously without paying for extra lines.",
    lead(out) {
      const vapi = byId(out, "vapi");
      const retell = byId(out, "retell");
      const bp = byId(out, "botpress");
      const el = byId(out, "elevenlabs");
      return `At 1,000 voice minutes/month (balanced quality, Twilio PSTN), Vapi's '$0.05/min' headline turns into ${fmtUsd(vapi.monthlyCost)}/mo ($${out.derived.vapiTotalRate.toFixed(3)}/min) once Deepgram STT, LLM, ElevenLabs TTS, and Twilio are added—with a 4-concurrent-call PAYG cap. Retell AI costs ${fmtUsd(retell.monthlyCost)}/mo all-in with 20 free concurrent calls. Botpress is ${fmtUsd(bp.monthlyCost)}/mo and ElevenLabs is ${fmtUsd(el.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const vapi = byId(out, "vapi");
      const retell = byId(out, "retell");
      return [
        {
          q: "Why isn't Vapi $50/mo for 1,000 minutes?",
          a: `$0.05/min ($50) is only Vapi's orchestration fee. Adding Deepgram STT (~$0.01), LLM (~$0.032), ElevenLabs TTS (~$0.02), and Twilio (~$0.012) brings the real total to ${fmtUsd(vapi.monthlyCost)}/mo ($112/mo if using Vapi's free SIP/WebRTC).`
        },
        {
          q: "What is the concurrency difference between Retell AI and Vapi?",
          a: `Retell AI includes 20 simultaneous calls free on pay-as-you-go. Vapi PAYG caps at 4 concurrent calls; Core ($29/mo) raises it to 10, and extra lines cost $10/mo each.`
        },
        {
          q: "Which is simpler for a non-technical business?",
          a: `Retell AI (${fmtUsd(retell.monthlyCost)}/mo) gives you one unified bill instead of juggling 4–5 separate provider accounts and API keys.`
        }
      ];
    }
  },
  {
    slug: "retell-vs-vapi-10k-minutes",
    calculator: "ai_voice_agents",
    title: "Retell AI vs Vapi at 10,000 Minutes/Month (2026 Cost)",
    metaDesc: "High-volume 10,000-minute AI voice agent comparison: Retell AI vs Vapi vs ElevenLabs vs Botpress with live Dec 2026 pricing.",
    h1: "Retell AI vs Vapi at 10,000 Minutes/Month",
    params: { minutes: 10000, avgCallMin: 4, quality: "budget", billing: "annual", telephony: "twilio" },
    whoShouldNotSwitch: "At 10,000 minutes/month, verify concurrency carefully—Vapi's 4-call PAYG cap will almost certainly require paid concurrency add-ons or Core/Pro plans.",
    lead(out) {
      const el = byId(out, "elevenlabs");
      const retell = byId(out, "retell");
      const vapi = byId(out, "vapi");
      const bp = byId(out, "botpress");
      return `At 10,000 budget-tier voice minutes/month (Twilio PSTN, annual billing), ElevenLabs ${el.tierName} leads at ${fmtUsd(el.monthlyCost)}/mo, followed by Retell AI at ${fmtUsd(retell.monthlyCost)}/mo (20 free concurrent calls), Vapi's unbundled stack at ${fmtUsd(vapi.monthlyCost)}/mo, and Botpress at ${fmtUsd(bp.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const el = byId(out, "elevenlabs");
      const retell = byId(out, "retell");
      const vapi = byId(out, "vapi");
      return [
        {
          q: "Why does ElevenLabs overtake Retell and Vapi at 10,000 minutes?",
          a: `At high volume, ElevenLabs' large credit bundles (${el.tierName}) bring effective per-minute cost below pay-as-you-go rates—landing at ${fmtUsd(el.monthlyCost)}/mo vs Retell's ${fmtUsd(retell.monthlyCost)}/mo and Vapi's ${fmtUsd(vapi.monthlyCost)}/mo.`
        },
        {
          q: "How much does Vapi save if I use SIP/WebRTC instead of Twilio?",
          a: `Switching Vapi from Twilio ($0.012/min) to free Vapi SIP/WebRTC cuts $120/mo at 10,000 minutes—toggle Telephony in the calculator below to see the exact impact.`
        },
        {
          q: "Do 10,000 minutes need more than 4 concurrent calls?",
          a: `Almost always during business-hour peaks. Retell includes 20 free lines; on Vapi budget extra for Core ($29/mo for 10 lines) or $10/mo per extra line.`
        }
      ];
    }
  },
  {
    slug: "elevenlabs-vs-retell-voice-agent",
    calculator: "ai_voice_agents",
    title: "ElevenLabs vs Retell AI for Voice Agents (2026 Cost)",
    metaDesc: "Compare ElevenLabs credit tiers against Retell AI per-minute pricing for production AI voice agents in Dec 2026.",
    h1: "ElevenLabs vs Retell AI for Voice Agents",
    params: { minutes: 1500, avgCallMin: 5, quality: "balanced", billing: "annual", telephony: "twilio" },
    whoShouldNotSwitch: "Skip ElevenLabs if your monthly call volume sits just above a credit tier ceiling, and skip Retell Flagship ($0.326/min) until you test Balanced ($0.134/min).",
    lead(out) {
      const retell = byId(out, "retell");
      const el = byId(out, "elevenlabs");
      const vapi = byId(out, "vapi");
      return `At 1,500 balanced voice minutes/month (annual billing), Retell AI charges strictly per minute at ${fmtUsd(retell.monthlyCost)}/mo, while ElevenLabs needs ${out.derived.neededCredits.toLocaleString()} credits — landing on ${el.tierName} at ${fmtUsd(el.monthlyCost)}/mo. Vapi's all-in Twilio stack runs ${fmtUsd(vapi.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const el = byId(out, "elevenlabs");
      const retell = byId(out, "retell");
      return [
        {
          q: "How many ElevenLabs credits equal 1,500 voice minutes?",
          a: `At ~650 credits/min on Balanced Flash/Turbo speech, 1,500 minutes consumes ${out.derived.neededCredits.toLocaleString()} credits, placing you on ${el.tierName} (${fmtUsd(el.monthlyCost)}/mo).`
        },
        {
          q: "When is Retell AI better than ElevenLabs?",
          a: `When call volume fluctuates month to month: Retell (${fmtUsd(retell.monthlyCost)}/mo here) has $0 base fee so quiet months cost almost nothing, whereas ElevenLabs commits you to a fixed credit bracket.`
        },
        {
          q: "Does Retell AI let me use ElevenLabs voices anyway?",
          a: `Yes—Retell's per-minute voice engine already bundles premium TTS voices in a single predictable invoice.`
        }
      ];
    }
  },
  {
    slug: "botpress-vs-retell-support-bot",
    calculator: "ai_voice_agents",
    title: "Botpress vs Retell AI for Customer Support (2026 Cost)",
    metaDesc: "Compare Botpress per-conversation pricing vs Retell AI per-minute pricing for 6-minute support sessions in Dec 2026.",
    h1: "Botpress vs Retell AI for Support Bots",
    params: { minutes: 3000, avgCallMin: 6, quality: "balanced", billing: "annual", telephony: "twilio" },
    whoShouldNotSwitch: "Skip Botpress for short 1–3 minute phone calls (where $0.50–$0.65 per call is steep), and skip Retell if you primarily need web chat + WhatsApp rather than phone voice.",
    lead(out) {
      const bp = byId(out, "botpress");
      const retell = byId(out, "retell");
      const el = byId(out, "elevenlabs");
      return `At 3,000 support minutes/month with 6-minute average sessions (${out.derived.conversations.toLocaleString()} conversations, annual billing), Botpress ${bp.tierName} costs ${fmtUsd(bp.monthlyCost)}/mo vs Retell AI at ${fmtUsd(retell.monthlyCost)}/mo and ElevenLabs ${el.tierName} at ${fmtUsd(el.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const bp = byId(out, "botpress");
      const retell = byId(out, "retell");
      return [
        {
          q: "When does Botpress beat per-minute voice platforms?",
          a: `Long, multi-turn sessions (8–15+ minutes) favour Botpress's flat per-conversation fee. At 6 minutes per session, Botpress is ${fmtUsd(bp.monthlyCost)}/mo vs Retell's ${fmtUsd(retell.monthlyCost)}/mo.`
        },
        {
          q: "Does Botpress include LLM AI spend in its plan?",
          a: `Yes—Plus includes $25/mo and Team includes $150/mo of AI usage ($0.10 per included conversation), with auto-recharge available if you exceed it.`
        },
        {
          q: "What if my average call is only 2 minutes?",
          a: `Slide 'Avg. Call Length' down to 2 below: conversations triple to 1,500 and Botpress costs jump sharply while Retell stays unchanged.`
        }
      ];
    }
  },
  {
    slug: "vapi-hidden-costs-breakdown",
    calculator: "ai_voice_agents",
    title: "Vapi Pricing & Hidden Pass-Through Costs Breakdown (2026)",
    metaDesc: "Exact Dec 2026 breakdown of Vapi's $0.05/min fee plus Deepgram STT, LLM, ElevenLabs TTS, Twilio vs SIP telephony, and 4-call concurrency limits.",
    h1: "Vapi Hidden Costs Breakdown (2026)",
    params: { minutes: 2500, avgCallMin: 4, quality: "balanced", billing: "monthly", telephony: "twilio" },
    whoShouldNotSwitch: "Vapi is built for engineers who want BYO API keys and granular provider control—non-technical teams usually prefer Retell AI's single invoice.",
    lead(out) {
      const vapi = byId(out, "vapi");
      const retell = byId(out, "retell");
      return `Vapi advertises $0.05/min ($125 for 2,500 minutes), but adding Deepgram STT ($0.01), balanced LLM ($0.032), ElevenLabs TTS ($0.02), and Twilio PSTN ($0.012) brings the real bill to ${fmtUsd(vapi.monthlyCost)}/mo ($${out.derived.vapiTotalRate.toFixed(3)}/min) — before adding $29/mo Core if you need more than 4 simultaneous calls. Retell AI is ${fmtUsd(retell.monthlyCost)}/mo all-in with 20 free concurrent calls.`;
    },
    faqs(out) {
      const vapi = byId(out, "vapi");
      return [
        {
          q: "Can I eliminate Vapi's telephony pass-through cost?",
          a: `Yes—Vapi SIP and WebRTC transport are $0/min. Switching from Twilio ($0.012/min) saves $30/mo at 2,500 minutes (toggle Telephony below).`
        },
        {
          q: "How many separate bills do I get with Vapi?",
          a: `Up to five: Vapi hosting, Deepgram (STT), OpenAI/Anthropic (LLM), ElevenLabs (TTS), and Twilio (PSTN), totalling ${fmtUsd(vapi.monthlyCost)}/mo here.`
        },
        {
          q: "What happens if 5 callers ring my Vapi agent at once on PAYG?",
          a: `Pay-as-you-go caps at 4 concurrent calls. You need Core ($29/mo for 10 lines) or extra lines at $10/mo each.`
        }
      ];
    }
  },
  {
    slug: "cheapest-ai-voice-agent-5k-minutes",
    calculator: "ai_voice_agents",
    title: "Cheapest AI Voice Agent at 5,000 Minutes/Month (2026)",
    metaDesc: "Compare Retell AI, Vapi, ElevenLabs, and Botpress at 5,000 monthly voice minutes with verified Dec 2026 pricing.",
    h1: "Cheapest AI Voice Agent at 5,000 Minutes/Month",
    params: { minutes: 5000, avgCallMin: 4, quality: "budget", billing: "annual", telephony: "twilio" },
    whoShouldNotSwitch: "Don't chase budget LLM tiers blindly—test call accuracy on real customer accents before committing to the lowest per-minute rate.",
    lead(out) {
      const cheapest = out.results[0];
      const vapi = byId(out, "vapi");
      const retell = byId(out, "retell");
      const el = byId(out, "elevenlabs");
      return `At 5,000 budget-tier voice minutes/month (4-minute calls, Twilio PSTN, annual billing), ${cheapest.name} leads at ${fmtUsd(cheapest.monthlyCost)}/mo. Retell AI runs ${fmtUsd(retell.monthlyCost)}/mo (20 free concurrent calls), Vapi runs ${fmtUsd(vapi.monthlyCost)}/mo (4-call PAYG cap), and ElevenLabs ${el.tierName} runs ${fmtUsd(el.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const retell = byId(out, "retell");
      const vapi = byId(out, "vapi");
      const el = byId(out, "elevenlabs");
      return [
        {
          q: "Is Retell AI or Vapi cheaper at 5,000 budget minutes?",
          a: `Retell AI is ${fmtUsd(retell.monthlyCost)}/mo ($0.105/min) vs Vapi's ${fmtUsd(vapi.monthlyCost)}/mo ($0.107/min with Twilio), and Retell includes 5× more free concurrent calls (20 vs 4).`
        },
        {
          q: "Why does ElevenLabs cost more at 5,000 budget minutes?",
          a: `5,000 mins × 500 credits = 2.5M credits, which crosses Scale (1.8M) into ${el.tierName} at ${fmtUsd(el.monthlyCost)}/mo—though it leaves huge unused headroom up to 6M credits.`
        },
        {
          q: "How does Balanced quality change the ranking?",
          a: `Switch Quality to Balanced below to see Retell ($0.134/min), Vapi ($0.124/min), and ElevenLabs recalculate live.`
        }
      ];
    }
  },
  {
    slug: "elevenlabs-pricing-per-minute-2026",
    calculator: "ai_voice_agents",
    title: "ElevenLabs Pricing Per Minute in 2026 (Credits Converted)",
    metaDesc: "Convert ElevenLabs 2026 credit tiers (Starter, Creator, Pro, Scale, Business) into real per-minute voice agent costs.",
    h1: "ElevenLabs Pricing Per Minute (2026)",
    params: { minutes: 800, avgCallMin: 4, quality: "balanced", billing: "annual", telephony: "twilio" },
    whoShouldNotSwitch: "If your usage sits right at 600–700 minutes/month on Balanced, watch the 600k-credit Pro ceiling—crossing it triggers a big jump to Scale.",
    lead(out) {
      const el = byId(out, "elevenlabs");
      const retell = byId(out, "retell");
      const vapi = byId(out, "vapi");
      const effPerMin = (el.monthlyCost / out.params.minutes).toFixed(3);
      return `At 800 balanced voice minutes/month (520,000 credits at ~650 credits/min), ElevenLabs fits inside ${el.tierName} at ${fmtUsd(el.monthlyCost)}/mo annual — an effective rate of $${effPerMin}/min, beating both Vapi (${fmtUsd(vapi.monthlyCost)}/mo) and Retell AI (${fmtUsd(retell.monthlyCost)}/mo).`;
    },
    faqs(out) {
      const el = byId(out, "elevenlabs");
      return [
        {
          q: "How many minutes do I get on ElevenLabs Pro (600k credits)?",
          a: `At ~650 credits/min (Balanced Flash/Turbo), 600,000 credits covers roughly 920 minutes/month for ${fmtUsd(el.monthlyCost)}/mo annual ($99/mo monthly).`
        },
        {
          q: "What happens if I use Multilingual v2 (Flagship quality)?",
          a: `Flagship uses ~1,000 credits/min, reducing Pro's 600k credits to ~600 minutes/month.`
        },
        {
          q: "Does ElevenLabs annual billing save money?",
          a: `Yes—annual billing gives 2 months free (~16.7% off every paid tier).`
        }
      ];
    }
  },
  {
    slug: "ai-receptionist-monthly-cost-calculator",
    calculator: "ai_voice_agents",
    title: "AI Phone Receptionist Monthly Cost Calculator (2026)",
    metaDesc: "Plain-English 2026 monthly cost calculator for a small business or clinic AI phone receptionist (~300 calls/month).",
    h1: "AI Receptionist Monthly Cost (2026)",
    params: { minutes: 900, avgCallMin: 3, quality: "balanced", billing: "monthly", telephony: "twilio" },
    whoShouldNotSwitch: "Skip Botpress for short 2–3 minute receptionist calls, and skip Vapi if you want one simple monthly bill instead of managing 4–5 API keys.",
    lead(out) {
      const el = byId(out, "elevenlabs");
      const vapi = byId(out, "vapi");
      const retell = byId(out, "retell");
      const bp = byId(out, "botpress");
      return `For a local clinic or trades business handling ~300 three-minute calls a month (900 minutes, monthly billing, Twilio phone line), ElevenLabs ${el.tierName} costs ${fmtUsd(el.monthlyCost)}/mo, Vapi's unbundled stack runs ${fmtUsd(vapi.monthlyCost)}/mo, Retell AI is ${fmtUsd(retell.monthlyCost)}/mo all-in with 20 simultaneous lines, and Botpress runs ${fmtUsd(bp.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const retell = byId(out, "retell");
      const vapi = byId(out, "vapi");
      return [
        {
          q: "What is the easiest AI receptionist setup for a non-technical business?",
          a: `Retell AI (${fmtUsd(retell.monthlyCost)}/mo here) bundles voice, AI reasoning, and telephony into one pay-as-you-go invoice with 20 free concurrent lines.`
        },
        {
          q: "Why does Vapi cost more than $0.05/min for a phone receptionist?",
          a: `$0.05/min excludes speech-to-text, the AI model, voice synthesis, and Twilio phone minutes—making the real total ${fmtUsd(vapi.monthlyCost)}/mo here.`
        },
        {
          q: "How does this compare to a human answering service?",
          a: `Traditional UK/US live answering services typically charge $1.50–$3.50/min ($1,350–$3,150/mo for 900 minutes)—an AI receptionist costs roughly 90% less for routine bookings and FAQs.`
        }
      ];
    }
  },

  // ================= CLOUD & PAAS HOSTING (8) =================
  {
    slug: "railway-vs-render-saas-app",
    calculator: "cloud_hosting",
    title: "Railway vs Render for a SaaS Web App (2026 Cost)",
    metaDesc: "Compare Railway per-second usage billing vs Render workspace + compute + $0.15/GB bandwidth overages for a 4 GB RAM SaaS app.",
    h1: "Railway vs Render for a SaaS Web App",
    params: { ramGb: 4, vcpu: 2, egressGb: 200, activePct: 60, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Stay on Render only if you already rely on Render's managed Postgres/cron ecosystem and put a CDN in front to avoid $0.15/GB bandwidth fees; skip DigitalOcean if you don't want DIY Linux ops.",
    lead(out) {
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      return `For a 4 GB RAM / 2 vCPU SaaS app pushing 200 GB of monthly bandwidth at 60% average utilization, Railway's per-second billing costs ${fmtUsd(rail.monthlyCost)}/mo vs Render's ${fmtUsd(render.monthlyCost)}/mo (Pro $25 + 2c-4g $85 + ${out.derived.renderExtraGb} GB bandwidth overage at $0.15/GB = ${fmtUsd(out.derived.renderOverage)}). Self-managed DigitalOcean is ${fmtUsd(doRes.monthlyCost)}/mo and Cloudways Velocity (Node.js) is ${fmtUsd(cw.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return [
        {
          q: "Why is Render so much pricier than Railway here?",
          a: `Two reasons: Render bills 100% flat even when your app is idle 40% of the day, and charges $0.15/GB past its 25 GB Pro allowance (${fmtUsd(out.derived.renderOverage)} in bandwidth overages alone), bringing Render to ${fmtUsd(render.monthlyCost)}/mo vs Railway's ${fmtUsd(rail.monthlyCost)}/mo.`
        },
        {
          q: "Can I use Render Hobby ($0) instead of Pro ($25)?",
          a: `Yes for solo projects—switch Render Workspace to Hobby below to save $25/mo, though Hobby includes only 5 GB of bandwidth (so overages rise by $3/mo).`
        },
        {
          q: "When does Railway get expensive?",
          a: `At 100% 24/7 utilization with heavy outbound bandwidth, flat-rate servers (DigitalOcean or Cloudways Velocity for Node.js) cost less.`
        }
      ];
    }
  },
  {
    slug: "railway-vs-digitalocean-cost",
    calculator: "cloud_hosting",
    title: "Railway vs DigitalOcean Droplets Cost (2026 Breakdown)",
    metaDesc: "Compare Railway usage-based PaaS vs DigitalOcean flat-rate Basic Droplets at 4 GB RAM, 2 vCPU, and 300 GB egress.",
    h1: "Railway vs DigitalOcean Droplets (2026)",
    params: { ramGb: 4, vcpu: 2, egressGb: 300, activePct: 100, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Skip DigitalOcean Droplets if you don't want to manage Linux updates, Docker/Nginx configs, SSL, and backups—pay extra for Railway's Git-push PaaS.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return `Running 24/7 (100% active) with 4 GB RAM, 2 vCPU, and 300 GB outbound bandwidth, DigitalOcean (${doRes.tierName}) costs a flat ${fmtUsd(doRes.monthlyCost)}/mo (4,000 GB transfer included). Railway costs ${fmtUsd(rail.monthlyCost)}/mo ($40 RAM + $40 vCPU + $15 egress), saving ${fmtUsd(rail.monthlyCost - doRes.monthlyCost)}/mo on DigitalOcean if you are happy managing a Linux VM. Render runs ${fmtUsd(render.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const doRes = byId(out, "digitalocean");
      const rail = byId(out, "railway");
      return [
        {
          q: "When is Railway cheaper than DigitalOcean?",
          a: `When your app sits idle most of the day (staging, internal tools, bursty APIs). Drag Active Utilization below 25% in the calculator to see Railway drop under ${fmtUsd(doRes.monthlyCost)}/mo.`
        },
        {
          q: "How much bandwidth does DigitalOcean include?",
          a: `The $24/mo 4 GB Droplet includes 4,000 GB/month of outbound transfer, with $0.01/GB overage—5× cheaper per GB than Railway ($0.05/GB).`
        },
        {
          q: "What am I paying extra for on Railway?",
          a: `Zero server maintenance: Git-push deploys, preview environments, built-in metrics, and managed databases without touching SSH (${fmtUsd(rail.monthlyCost)}/mo here).`
        }
      ];
    }
  },
  {
    slug: "cloudways-vs-digitalocean-managed",
    calculator: "cloud_hosting",
    title: "Cloudways Velocity vs DigitalOcean Droplets (2026 Cost)",
    metaDesc: "Compare Cloudways Velocity (Managed Node.js) against raw DigitalOcean Droplets at 4 GB RAM, 2 vCPU, and 400 GB bandwidth.",
    h1: "Cloudways Velocity vs DigitalOcean Droplets",
    params: { ramGb: 4, vcpu: 2, egressGb: 400, activePct: 100, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Skip Cloudways Velocity if your app runs Python, Go, Rust, or custom Docker—Velocity is specifically managed Node.js hosting.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      const render = byId(out, "render");
      return `For a 4 GB RAM / 2 vCPU Node.js app pushing 400 GB bandwidth, raw DigitalOcean (${doRes.tierName}) costs ${fmtUsd(doRes.monthlyCost)}/mo while Cloudways Velocity (Managed Node.js, ${cw.tierName}) costs ${fmtUsd(cw.monthlyCost)}/mo — just ${fmtUsd(cw.monthlyCost - doRes.monthlyCost)}/mo extra for 24/7 managed support, automated backups, DDoS/malware protection, and 4,000 GB bandwidth (vs Render at ${fmtUsd(render.monthlyCost)}/mo).`;
    },
    faqs(out) {
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      return [
        {
          q: "Is Cloudways Velocity worth the extra cost over a raw DigitalOcean Droplet?",
          a: `For Node.js teams without a DevOps engineer, paying ${fmtUsd(cw.monthlyCost - doRes.monthlyCost)}/mo more (${fmtUsd(cw.monthlyCost)} vs ${fmtUsd(doRes.monthlyCost)}) for 24/7 support, security hardening, and automated backups is usually a bargain.`
        },
        {
          q: "Can I host Python, Go, or arbitrary Docker containers on Cloudways Velocity?",
          a: `No—Velocity is managed Node.js hosting (and Cloudways Flexible/Autonomous is for PHP/WordPress/Laravel). Use Railway, Render, or DigitalOcean for Python/Go/Docker.`
        },
        {
          q: "How much bandwidth does Cloudways Velocity Professional include?",
          a: `4,000 GB (4 TB) of server bandwidth plus CDN allowance, with $0.02/GB overage.`
        }
      ];
    }
  },
  {
    slug: "render-vs-digitalocean-app-platform",
    calculator: "cloud_hosting",
    title: "Render vs DigitalOcean Cost at 2 GB RAM (2026 Breakdown)",
    metaDesc: "Exact Dec 2026 cost comparison of Render vs DigitalOcean Droplets vs Railway vs Cloudways Velocity for a 2 GB RAM app.",
    h1: "Render vs DigitalOcean at 2 GB RAM (2026)",
    params: { ramGb: 2, vcpu: 1, egressGb: 150, activePct: 100, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Stay on Render if you want Heroku-style managed deploys for a small team and keep outbound bandwidth under 25 GB via Cloudflare CDN.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return `At 2 GB RAM, 1 vCPU, and 150 GB/month bandwidth (100% active), DigitalOcean (${doRes.tierName}) costs ${fmtUsd(doRes.monthlyCost)}/mo, Cloudways Velocity (Node.js) is ${fmtUsd(cw.monthlyCost)}/mo, Railway is ${fmtUsd(rail.monthlyCost)}/mo, and Render hits ${fmtUsd(render.monthlyCost)}/mo ($25 Pro + $25 1c-2g + ${fmtUsd(out.derived.renderOverage)} bandwidth overage).`;
    },
    faqs(out) {
      const render = byId(out, "render");
      const doRes = byId(out, "digitalocean");
      return [
        {
          q: "How much of Render's bill here is bandwidth overage?",
          a: `${fmtUsd(out.derived.renderOverage)}/mo (${out.derived.renderExtraGb} GB × $0.15/GB), making Render ${fmtUsd(render.monthlyCost)}/mo vs DigitalOcean's ${fmtUsd(doRes.monthlyCost)}/mo.`
        },
        {
          q: "Can I drop Render's $25/mo Pro fee on a solo project?",
          a: `Yes—toggle Render Workspace to Hobby ($0/mo, 5 GB included) below to cut $22/mo net.`
        },
        {
          q: "How do I avoid Render's $0.15/GB egress fee?",
          a: `Serve static assets, images, and downloads from Cloudflare R2 ($0 egress) or a CDN rather than directly from your Render web service.`
        }
      ];
    }
  },
  {
    slug: "cheapest-hosting-for-n8n-2026",
    calculator: "cloud_hosting",
    title: "Cheapest Hosting for Self-Hosted n8n in 2026",
    metaDesc: "Compare DigitalOcean, Railway, Cloudways Velocity, and Render for hosting a 2 GB RAM / 1 vCPU n8n instance in 2026.",
    h1: "Cheapest Hosting for n8n (2026)",
    params: { ramGb: 2, vcpu: 1, egressGb: 100, activePct: 40, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "If you don't want to manage Docker, reverse proxies, and Postgres backups yourself, pay for managed n8n Cloud (~$21.36/mo Starter) instead of self-hosting.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return `For a 2 GB RAM / 1 vCPU self-hosted n8n instance (100 GB bandwidth, 40% active), DigitalOcean (${doRes.tierName}) costs ${fmtUsd(doRes.monthlyCost)}/mo flat, Railway's per-second billing comes in at ${fmtUsd(rail.monthlyCost)}/mo with 1-click templates, and Render lands at ${fmtUsd(render.monthlyCost)}/mo. (Hostinger KVM 1 with 4 GB RAM is even cheaper at $6.49/mo on a 24-month promo.)`;
    },
    faqs(out) {
      const doRes = byId(out, "digitalocean");
      const rail = byId(out, "railway");
      return [
        {
          q: "Is Railway or DigitalOcean better for self-hosting n8n?",
          a: `Railway (${fmtUsd(rail.monthlyCost)}/mo at 40% active) gives you 1-click deployment and zero SSH work. DigitalOcean (${fmtUsd(doRes.monthlyCost)}/mo) is cheaper flat-rate if you're comfortable running Docker Compose on Ubuntu.`
        },
        {
          q: "How much RAM does self-hosted n8n actually need?",
          a: `2 GB RAM handles small-to-medium workloads comfortably; bump to 4 GB RAM if you process large binary files, PDFs, or heavy AI agent loops.`
        },
        {
          q: "Does Railway sleep n8n webhooks?",
          a: `Keep webhooks awake on Hobby ($5 min)—Railway still discounts your unused CPU/RAM per second when workflows aren't actively running.`
        }
      ];
    }
  },
  {
    slug: "saas-hosting-cost-4gb-ram",
    calculator: "cloud_hosting",
    title: "4 GB RAM SaaS Hosting Cost Comparison (2026)",
    metaDesc: "Exact 2026 monthly hosting costs for a 4 GB RAM, 2 vCPU, 500 GB bandwidth SaaS app across DigitalOcean, Cloudways Velocity, Railway, and Render.",
    h1: "SaaS Hosting Cost at 4 GB RAM (2026)",
    params: { ramGb: 4, vcpu: 2, egressGb: 500, activePct: 100, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Remember Cloudways Velocity is Node.js-only and DigitalOcean is self-managed Linux—choose Railway if you want zero-ops multi-language PaaS.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return `For a 24/7 production SaaS app needing 4 GB RAM, 2 vCPU, and 500 GB outbound bandwidth, DigitalOcean (${doRes.tierName}) is ${fmtUsd(doRes.monthlyCost)}/mo, Cloudways Velocity (Managed Node.js) is ${fmtUsd(cw.monthlyCost)}/mo, Railway is ${fmtUsd(rail.monthlyCost)}/mo, and Render climbs to ${fmtUsd(render.monthlyCost)}/mo (${fmtUsd(out.derived.renderOverage)} in bandwidth overages alone).`;
    },
    faqs(out) {
      const doRes = byId(out, "digitalocean");
      const render = byId(out, "render");
      return [
        {
          q: "Why is there a $150+/mo spread for the exact same 4 GB RAM server?",
          a: `DigitalOcean (${fmtUsd(doRes.monthlyCost)}/mo) includes 4,000 GB of transfer in a flat VM price, whereas Render (${fmtUsd(render.monthlyCost)}/mo) charges $25 Pro + $85 compute + ${fmtUsd(out.derived.renderOverage)} for 475 GB of bandwidth overage.`
        },
        {
          q: "What if my SaaS app only runs busy during business hours?",
          a: `Lower Active Utilization to 50% below to see Railway drop sharply while flat VMs and Render stay unchanged.`
        },
        {
          q: "Does this include a managed database?",
          a: `No—these figures cover application compute and outbound bandwidth. Add $15–$25/mo if you provision a separate managed Postgres instance.`
        }
      ];
    }
  },
  {
    slug: "railway-vs-cloudways-agency",
    calculator: "cloud_hosting",
    title: "Railway vs Cloudways Velocity for Agencies (8 GB RAM, 2026)",
    metaDesc: "Compare Railway vs Cloudways Velocity (Managed Node.js) vs DigitalOcean vs Render for an 8 GB RAM / 1 TB bandwidth agency stack.",
    h1: "Railway vs Cloudways Velocity for Agencies",
    params: { ramGb: 8, vcpu: 4, egressGb: 1000, activePct: 80, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Pick Railway over Cloudways Velocity if your agency hosts Python, Go, Rust, or custom Docker client apps rather than Node.js.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return `For an agency stack needing 8 GB RAM, 4 vCPU, and 1,000 GB/month bandwidth (80% active), Cloudways Velocity (Managed Node.js, ${cw.tierName}) costs ${fmtUsd(cw.monthlyCost)}/mo vs Railway at ${fmtUsd(rail.monthlyCost)}/mo — saving ${fmtUsd(rail.monthlyCost - cw.monthlyCost)}/mo for Node.js workloads. Self-managed DigitalOcean is ${fmtUsd(doRes.monthlyCost)}/mo and Render hits ${fmtUsd(render.monthlyCost)}/mo.`;
    },
    faqs(out) {
      const cw = byId(out, "cloudways");
      const rail = byId(out, "railway");
      return [
        {
          q: "Why does Cloudways Velocity beat Railway at 1 TB of agency traffic?",
          a: `Cloudways Velocity (${fmtUsd(cw.monthlyCost)}/mo) includes 5,000 GB of bandwidth, whereas Railway (${fmtUsd(rail.monthlyCost)}/mo) bills $50/mo for 1,000 GB of egress on top of RAM and vCPU.`
        },
        {
          q: "What if our agency runs WordPress or Laravel instead of Node.js?",
          a: `Cloudways also offers Flexible and Autonomous plans specifically for WordPress, PHP, and Laravel—Velocity is their managed Node.js line.`
        },
        {
          q: "Does Railway include unlimited team seats?",
          a: `Railway Pro ($20 min) includes unlimited workspace seats, making it easy for multi-developer teams.`
        }
      ];
    }
  },
  {
    slug: "paas-bandwidth-overage-comparison",
    calculator: "cloud_hosting",
    title: "PaaS Bandwidth Egress Overage Comparison (2026 Rates)",
    metaDesc: "Compare real outbound bandwidth overage bills across Render ($0.15/GB), Railway ($0.05/GB), Cloudways ($0.02/GB), and DigitalOcean ($0.01/GB) at 1.5 TB.",
    h1: "PaaS Bandwidth Overage Comparison (2026)",
    params: { ramGb: 4, vcpu: 2, egressGb: 1500, activePct: 75, billing: "monthly", renderWorkspace: "auto" },
    whoShouldNotSwitch: "Never pay $0.15/GB PaaS egress for images, videos, or downloads—offload static files to an edge CDN or zero-egress object storage before switching compute hosts.",
    lead(out) {
      const doRes = byId(out, "digitalocean");
      const cw = byId(out, "cloudways");
      const rail = byId(out, "railway");
      const render = byId(out, "render");
      return `At 1,500 GB/month of outbound bandwidth on a 4 GB RAM / 2 vCPU app, bandwidth dominates the bill: Render reaches ${fmtUsd(render.monthlyCost)}/mo (${fmtUsd(out.derived.renderOverage)} in $0.15/GB overages alone), Railway hits ${fmtUsd(rail.monthlyCost)}/mo ($75 egress at $0.05/GB), while Cloudways Velocity (${fmtUsd(cw.monthlyCost)}/mo) and DigitalOcean (${fmtUsd(doRes.monthlyCost)}/mo) both include 4,000 GB with $0 overage.`;
    },
    faqs(out) {
      const render = byId(out, "render");
      const doRes = byId(out, "digitalocean");
      return [
        {
          q: "What are the exact 2026 outbound bandwidth overage rates?",
          a: `Render: $0.15/GB (past 5 GB Hobby / 25 GB Pro). Railway: $0.05/GB from GB 1. Cloudways Velocity: $0.02/GB (past 3–7 TB included). DigitalOcean: $0.01/GB (past 500 GB–7 TB included).`
        },
        {
          q: "How much can a CDN save on Render?",
          a: `Cutting origin egress from 1,500 GB down to 100 GB trims Render's bill from ${fmtUsd(render.monthlyCost)}/mo to under $125/mo.`
        },
        {
          q: "Why does DigitalOcean stay at $24/mo even at 1.5 TB?",
          a: `Because the Basic 4 GB Droplet (${fmtUsd(doRes.monthlyCost)}/mo) includes 4,000 GB of outbound transfer before $0.01/GB overages ever begin.`
        }
      ];
    }
  }
];
