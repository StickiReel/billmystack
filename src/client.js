// BillMyStack client-side interactive calculator controller (zero cookies, zero trackers)
import {
  calculateAutomation,
  calculateAiVoice,
  calculateCloudHosting,
  fmtUsd,
  fmtEur
} from "/assets/calculators-engine.mjs";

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

function initTheme() {
  const saved = localStorage.getItem("bms-theme");
  if (saved === "dark" || saved === "light") {
    document.documentElement.setAttribute("data-theme", saved);
  }
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;
  const syncLabel = () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    btn.textContent = isDark ? "Light" : "Dark";
    btn.setAttribute("aria-pressed", String(isDark));
  };
  syncLabel();
  btn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("bms-theme", next);
    syncLabel();
  });
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getQueryParams() {
  const out = {};
  const sp = new URLSearchParams(window.location.search);
  for (const [k, v] of sp.entries()) out[k] = v;
  return out;
}

function runEngine(type, params) {
  if (type === "automation") return calculateAutomation(PRICING, params);
  if (type === "ai_voice_agents") return calculateAiVoice(PRICING, params);
  if (type === "cloud_hosting") return calculateCloudHosting(PRICING, params);
  return null;
}

function toMarkdownTable(out) {
  const verified = PRICING?.meta?.lastVerified || PRICING?.verifiedDate || "2026-12-23";
  const rows = [
    "| Provider | Tier | Monthly (USD) | Annual (USD) | Formula |",
    "| :--- | :--- | ---: | ---: | :--- |"
  ];
  for (const r of out.results) {
    const mo = r.eurCost ? `${fmtUsd(r.monthlyCost)} (${fmtEur(r.eurCost)})` : fmtUsd(r.monthlyCost);
    const yr = fmtUsd(r.monthlyCost * 12);
    rows.push(`| ${r.name} | ${r.tierName} | ${mo} | ${yr} | ${r.formula || r.breakdown} |`);
  }
  rows.push(`
*Verified ${verified} via BillMyStack (https://billmystack.com)*`);
  return rows.join("\n");
}

function renderVendorRows(container, calcOut) {
  const maxCost = Math.max(...calcOut.results.map(r => r.monthlyCost), 1);
  const verified = PRICING?.meta?.lastVerified || PRICING?.verifiedDate || "2026-12-23";

  container.innerHTML = calcOut.results.map(r => {
    const pct = Math.max(2, Math.min(100, Math.round((r.monthlyCost / maxCost) * 100)));
    const aff = (AFFILIATES && AFFILIATES.vendors && AFFILIATES.vendors[r.id]) || {
      url: r.sourceUrl,
      cta: "Official Pricing",
      isAffiliate: false
    };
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
              <div>Selected tier: <strong>${esc(r.tierName)}</strong> · Annualized: <strong>${fmtUsd(r.monthlyCost * 12)}/yr</strong> · Verified ${esc(verified)}</div>
            </div>
          </details>
          <a class="vendor-link" href="${esc(aff.url)}" target="_blank" rel="${rel}">${esc(aff.cta || "Official Pricing")} ↗</a>
        </div>
      </div>
    `;
  }).join("");
}

function mountCalculator(root) {
  const type = root.getAttribute("data-calc-type");
  if (!type) return;

  const listEl = root.querySelector("[data-vendor-list]");
  const bannerEl = root.querySelector("[data-savings-banner]");
  const copyLinkBtn = root.querySelector("[data-copy-link]");
  const copyMdBtn = root.querySelector("[data-copy-md]");
  const billingBtns = root.querySelectorAll("[data-billing]");
  const presetBtns = root.querySelectorAll("[data-preset]");

  const state = {
    billing: root.getAttribute("data-default-billing") || "annual"
  };

  const qp = getQueryParams();
  if (qp.billing === "monthly" || qp.billing === "annual") state.billing = qp.billing;

  const controls = root.querySelectorAll("[data-param]");
  controls.forEach(el => {
    const key = el.getAttribute("data-param");
    if (qp[key] !== undefined) {
      if (el.type === "radio") {
        if (el.value === qp[key]) el.checked = true;
      } else {
        el.value = qp[key];
      }
    }
  });

  function readState() {
    const params = { billing: state.billing };
    controls.forEach(el => {
      const key = el.getAttribute("data-param");
      if (el.type === "radio") {
        if (el.checked) params[key] = el.value;
      } else if (el.type === "range" || el.type === "number") {
        params[key] = Number(el.value);
      } else {
        params[key] = el.value;
      }
    });
    return params;
  }

  function applyParams(p) {
    if (p.billing === "monthly" || p.billing === "annual") {
      state.billing = p.billing;
      billingBtns.forEach(b => b.classList.toggle("active", b.getAttribute("data-billing") === state.billing));
    }
    controls.forEach(el => {
      const key = el.getAttribute("data-param");
      if (p[key] === undefined) return;
      if (el.type === "radio") {
        el.checked = el.value === String(p[key]);
      } else {
        el.value = String(p[key]);
      }
    });
  }

  let lastOut = null;

  function update() {
    const params = readState();
    const out = runEngine(type, params);
    if (!out) return;
    lastOut = out;
    if (bannerEl) bannerEl.textContent = out.headlineSavings;
    if (listEl) renderVendorRows(listEl, out);
  }

  controls.forEach(el => {
    const key = el.getAttribute("data-param");
    const syncSiblings = () => {
      presetBtns.forEach(b => b.classList.remove("active"));
      if (el.type === "range" || el.type === "number") {
        root.querySelectorAll(`[data-param="${key}"]`).forEach(other => {
          if (other !== el) other.value = el.value;
        });
      }
      update();
    };
    el.addEventListener("input", syncSiblings);
    el.addEventListener("change", syncSiblings);
  });

  billingBtns.forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-billing") === state.billing);
    btn.addEventListener("click", () => {
      state.billing = btn.getAttribute("data-billing");
      billingBtns.forEach(b => b.classList.toggle("active", b === btn));
      presetBtns.forEach(b => b.classList.remove("active"));
      update();
    });
  });

  presetBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      try {
        const p = JSON.parse(btn.getAttribute("data-preset") || "{}");
        applyParams(p);
        presetBtns.forEach(b => b.classList.toggle("active", b === btn));
        update();
      } catch {}
    });
  });

  if (copyLinkBtn) {
    copyLinkBtn.addEventListener("click", async () => {
      const params = readState();
      const url = new URL(window.location.href);
      url.search = "";
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
      try {
        await navigator.clipboard.writeText(url.toString());
        const prev = copyLinkBtn.textContent;
        copyLinkBtn.textContent = "Link copied";
        setTimeout(() => { copyLinkBtn.textContent = prev; }, 1800);
      } catch {}
    });
  }

  if (copyMdBtn) {
    copyMdBtn.addEventListener("click", async () => {
      if (!lastOut) return;
      try {
        await navigator.clipboard.writeText(toMarkdownTable(lastOut));
        const prev = copyMdBtn.textContent;
        copyMdBtn.textContent = "Markdown copied";
        setTimeout(() => { copyMdBtn.textContent = prev; }, 1800);
      } catch {}
    });
  }

  update();
}

function initHomeTabs() {
  const tabs = document.querySelectorAll("[data-home-tab]");
  const panels = document.querySelectorAll("[data-home-panel]");
  if (!tabs.length) return;
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-home-tab");
      tabs.forEach(t => {
        const on = t === tab;
        t.classList.toggle("active", on);
        t.setAttribute("aria-selected", String(on));
      });
      panels.forEach(p => {
        p.style.display = p.getAttribute("data-home-panel") === target ? "block" : "none";
      });
    });
  });
}

function initEmbedGenerator() {
  const select = document.getElementById("embed-calc-select");
  const codeEl = document.getElementById("embed-snippet-code");
  const preview = document.getElementById("embed-preview-frame");
  const copyBtn = document.getElementById("embed-copy-btn");
  if (!select || !codeEl || !preview) return;

  function sync() {
    const calc = select.value;
    const src = `https://billmystack.com/embed/widget.html?calc=${calc}`;
    preview.src = `/embed/widget.html?calc=${calc}`;
    codeEl.textContent = `<iframe src="${src}" title="BillMyStack Pricing Calculator" width="100%" height="760" style="border:1px solid #E5E2DC;border-radius:8px;" loading="lazy"></iframe>\n<p style="font-size:12px;margin-top:6px;">Powered by <a href="https://billmystack.com/" rel="noopener">BillMyStack — Live 2026 Software Cost Calculators</a></p>`;
  }

  select.addEventListener("change", sync);
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(codeEl.textContent);
        copyBtn.textContent = "Embed code copied";
        setTimeout(() => { copyBtn.textContent = "Copy Embed Code"; }, 1800);
      } catch {}
    });
  }
  sync();
}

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
  initTheme();
  await loadData();
  initHomeTabs();
  initEmbedWidget();
  initEmbedGenerator();
  document.querySelectorAll("[data-calc-type]").forEach(mountCalculator);
})();
