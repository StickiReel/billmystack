import {
  calculateAutomation,
  calculateAiVoice,
  calculateCloudHosting,
  fmtUsd
} from "./calculators-engine.mjs";

// Theme toggle (localStorage only — zero cookies)
(function initTheme() {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem("bms_theme") : null;
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);

  const btn = document.getElementById("theme-toggle");
  if (btn) {
    const syncLabel = () => {
      const cur = document.documentElement.getAttribute("data-theme");
      btn.textContent = cur === "dark" ? "Light Mode" : "Dark Mode";
    };
    syncLabel();
    btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("bms_theme", next); } catch {}
      syncLabel();
    });
  }
})();

let PRICING = null;
let AFFILIATES = null;

async function loadData() {
  if (PRICING && AFFILIATES) return;
  const [pRes, aRes] = await Promise.all([
    fetch("/data/pricing-2026.json"),
    fetch("/data/affiliates.json")
  ]);
  PRICING = await pRes.json();
  AFFILIATES = await aRes.json();
}

function getQueryParams() {
  const sp = new URLSearchParams(window.location.search);
  const out = {};
  for (const [k, v] of sp.entries()) out[k] = v;
  return out;
}

function renderResults(root, calcOut) {
  const maxCost = Math.max(...calcOut.results.map(r => r.monthlyCost), 1);
  const banner = root.querySelector("[data-savings-banner]");
  if (banner) banner.textContent = calcOut.headlineSavings;

  const derivedEl = root.querySelector("[data-derived]");
  if (derivedEl) {
    if (calcOut.calculator === "automation") {
      derivedEl.textContent = `Workflow runs: ${calcOut.derived.runsPerMonth.toLocaleString()}/mo · Make credits: ${calcOut.derived.makeCredits.toLocaleString()}/mo · n8n execs: ${calcOut.derived.n8nExecutions.toLocaleString()}/mo`;
    } else if (calcOut.calculator === "ai_voice_agents") {
      derivedEl.textContent = `Est. sessions: ${calcOut.derived.conversations.toLocaleString()}/mo · ElevenLabs credits: ${calcOut.derived.neededCredits.toLocaleString()}/mo · Vapi stack: $${calcOut.derived.vapiTotalRate.toFixed(3)}/min`;
    } else {
      derivedEl.textContent = `Render BW overage: ${calcOut.derived.renderExtraGb.toLocaleString()} GB (${fmtUsd(calcOut.derived.renderOverage)}/mo @ $0.15/GB)`;
    }
  }

  const list = root.querySelector("[data-vendor-list]");
  if (!list) return;
  list.innerHTML = "";

  for (const r of calcOut.results) {
    const aff = (AFFILIATES && AFFILIATES.vendors && AFFILIATES.vendors[r.id]) || {
      url: r.sourceUrl,
      cta: "View Pricing",
      isAffiliate: false
    };
    const pct = Math.max(4, Math.round((r.monthlyCost / maxCost) * 100));
    const row = document.createElement("div");
    row.className = "vendor-row" + (r.isCheapest ? " is-cheapest" : "") + (r.isBestValue ? " is-best" : "") + (r.isAnchor ? " is-anchor" : "");

    const badges = [];
    if (r.isCheapest) badges.push('<span class="badge badge-cheapest">Cheapest Option</span>');
    if (r.isBestValue) badges.push('<span class="badge badge-best">Best Value</span>');
    if (r.isAnchor) badges.push('<span class="badge badge-anchor">Price Anchor</span>');

    const rel = aff.isAffiliate ? "sponsored noopener noreferrer" : "noopener noreferrer";

    row.innerHTML = `
      <div class="vendor-top">
        <div class="vendor-name-wrap">
          <span class="vendor-name">${r.name}</span>
          ${badges.join("")}
        </div>
        <div class="vendor-price-wrap">
          <span class="vendor-price">${fmtUsd(r.monthlyCost)}</span>
          <span class="vendor-unit">/mo</span>
        </div>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width: ${pct}%"></div></div>
      <div class="vendor-bottom">
        <div class="vendor-math"><strong>Why it costs this:</strong> ${r.breakdown}</div>
        <a class="cta-link" href="${aff.url}" target="_blank" rel="${rel}">${aff.cta} →</a>
      </div>
    `;
    list.appendChild(row);
  }
}

function mountCalculator(root) {
  const type = root.getAttribute("data-calc-type");
  const defaults = JSON.parse(root.getAttribute("data-defaults") || "{}");
  const qp = getQueryParams();

  const state = {
    billing: qp.billing || defaults.billing || "annual",
    tasks: Number(qp.tasks || defaults.tasks || 50000),
    steps: Number(qp.steps || defaults.steps || 5),
    minutes: Number(qp.minutes || defaults.minutes || 2000),
    avgCallMin: Number(qp.avgCallMin || defaults.avgCallMin || 4),
    quality: qp.quality || defaults.quality || "balanced",
    ramGb: Number(qp.ramGb || defaults.ramGb || 4),
    vcpu: Number(qp.vcpu || defaults.vcpu || 2),
    egressGb: Number(qp.egressGb || defaults.egressGb || 200),
    activePct: Number(qp.activePct || defaults.activePct || 80)
  };

  function recompute() {
    if (!PRICING) return;
    let out;
    if (type === "automation") out = calculateAutomation(PRICING, state);
    else if (type === "ai_voice_agents") out = calculateAiVoice(PRICING, state);
    else out = calculateCloudHosting(PRICING, state);
    renderResults(root, out);
  }

  // Bind range <-> number pairs
  root.querySelectorAll("[data-bind]").forEach(el => {
    const key = el.getAttribute("data-bind");
    if (state[key] !== undefined) el.value = state[key];
    el.addEventListener("input", () => {
      const val = Number(el.value);
      if (Number.isFinite(val)) {
        state[key] = val;
        root.querySelectorAll(`[data-bind="${key}"]`).forEach(peer => {
          if (peer !== el) peer.value = val;
        });
        recompute();
      }
    });
  });

  // Billing toggle
  root.querySelectorAll("[data-billing]").forEach(btn => {
    const val = btn.getAttribute("data-billing");
    btn.classList.toggle("active", val === state.billing);
    btn.addEventListener("click", () => {
      state.billing = val;
      root.querySelectorAll("[data-billing]").forEach(b => b.classList.toggle("active", b === btn));
      recompute();
    });
  });

  // Quality segmented buttons (AI voice)
  root.querySelectorAll("[data-quality]").forEach(btn => {
    const val = btn.getAttribute("data-quality");
    btn.classList.toggle("active", val === state.quality);
    btn.addEventListener("click", () => {
      state.quality = val;
      root.querySelectorAll("[data-quality]").forEach(b => b.classList.toggle("active", b === btn));
      recompute();
    });
  });

  // Copy shareable link
  const shareBtn = root.querySelector("[data-share-btn]");
  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      const url = new URL(window.location.href);
      url.search = "";
      if (type === "automation") {
        url.searchParams.set("tasks", String(state.tasks));
        url.searchParams.set("steps", String(state.steps));
        url.searchParams.set("billing", state.billing);
      } else if (type === "ai_voice_agents") {
        url.searchParams.set("minutes", String(state.minutes));
        url.searchParams.set("avgCallMin", String(state.avgCallMin));
        url.searchParams.set("quality", state.quality);
        url.searchParams.set("billing", state.billing);
      } else {
        url.searchParams.set("ramGb", String(state.ramGb));
        url.searchParams.set("vcpu", String(state.vcpu));
        url.searchParams.set("egressGb", String(state.egressGb));
        url.searchParams.set("activePct", String(state.activePct));
      }
      try {
        await navigator.clipboard.writeText(url.toString());
        const old = shareBtn.textContent;
        shareBtn.textContent = "Link Copied!";
        setTimeout(() => { shareBtn.textContent = old; }, 1800);
      } catch {
        window.history.replaceState({}, "", url.toString());
      }
    });
  }

  recompute();
}

// Homepage quick-switch tabs
function initHomeTabs() {
  const tabs = document.querySelectorAll("[data-home-tab]");
  const panels = document.querySelectorAll("[data-home-panel]");
  if (!tabs.length) return;
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-home-tab");
      tabs.forEach(t => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", t === tab ? "true" : "false");
      });
      panels.forEach(p => {
        p.style.display = p.getAttribute("data-home-panel") === target ? "block" : "none";
      });
    });
  });
}

// Embed generator page controls
function initEmbedGenerator() {
  const select = document.getElementById("embed-calc-select");
  const codeEl = document.getElementById("embed-snippet-code");
  const preview = document.getElementById("embed-preview-frame");
  const copyBtn = document.getElementById("embed-copy-btn");
  if (!select || !codeEl || !preview) return;

  function sync() {
    const calc = select.value;
    const src = `https://billmystack.com/embed/widget.html?calc=${calc}`;
    const localSrc = `/embed/widget.html?calc=${calc}`;
    preview.src = localSrc;
    codeEl.textContent = `<iframe src="${src}" title="BillMyStack Pricing Calculator" width="100%" height="620" style="border:1px solid #e2e8f0;border-radius:12px;" loading="lazy"></iframe>\n<p style="font-size:12px;margin-top:6px;">Powered by <a href="https://billmystack.com/" rel="noopener">BillMyStack — Live 2026 SaaS Pricing Calculators</a></p>`;
  }

  select.addEventListener("change", sync);
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(codeEl.textContent);
        copyBtn.textContent = "Copied Embed Code!";
        setTimeout(() => { copyBtn.textContent = "Copy Embed Code"; }, 1800);
      } catch {}
    });
  }
  sync();
}

// Standalone embed widget page
function initEmbedWidget() {
  const widgetRoot = document.getElementById("embed-widget-mount");
  if (!widgetRoot) return;
  const qp = getQueryParams();
  const calc = ["automation", "ai_voice_agents", "cloud_hosting"].includes(qp.calc) ? qp.calc : "automation";
  document.querySelectorAll("[data-embed-panel]").forEach(el => {
    el.style.display = el.getAttribute("data-embed-panel") === calc ? "block" : "none";
  });
}

(async function boot() {
  await loadData();
  initHomeTabs();
  initEmbedWidget();
  initEmbedGenerator();
  document.querySelectorAll("[data-calc-type]").forEach(mountCalculator);
})();
