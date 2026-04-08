// TruthShield AI — job_scanner.js
// Auto-runs on LinkedIn, Naukri, Indeed, Foundit to inject fraud badge

const SITES = {
  "linkedin.com": {
    title:    [".job-details-jobs-unified-top-card__job-title h1",
               ".jobs-unified-top-card__job-title h1",
               "h1.t-24.t-bold",
               "h1"],
    desc:     [".jobs-description__content .jobs-box__html-content",
               ".jobs-description-content__text",
               ".jobs-description__content",
               "#job-details"],
    company:  [".job-details-jobs-unified-top-card__company-name a",
               ".jobs-unified-top-card__company-name a"],
    inject:   [".jobs-apply-button--top-card",
               ".jobs-unified-top-card__content--two-pane",
               ".jobs-details__main-content"],
  },
  "naukri.com": {
    title:    [".jd-header-title", "h1.jd-header-title", ".jobId-title", "h1"],
    desc:     [".job-desc", ".dang-inner-html", ".jd-description", ".job-description"],
    company:  [".jd-header-comp-name", ".comp-name"],
    inject:   [".apply-button-container", ".apply-btn-container", ".applyButton"],
  },
  "indeed.com": {
    title:    ["h1[data-testid='simcenter-title']",
               ".jobsearch-JobInfoHeader-title",
               "h1.jobsearch-JobInfoHeader-title"],
    desc:     ["#jobDescriptionText",
               ".jobsearch-jobDescriptionText",
               "[data-testid='job-description']"],
    company:  ["[data-testid='inlineHeader-companyName'] a",
               ".jobsearch-InlineCompanyRating-companyHeader"],
    inject:   ["#indeedApplyButton",
               ".jobsearch-IndeedApplyButton-buttonWrapper",
               ".jobsearch-ViewJobButtons-buttonWrapper"],
  },
  "foundit.in": {
    title:    [".jdTitle", "h1.jobTitle", ".job-title", "h1"],
    desc:     [".jdDetail", ".jdDetailOverflow", ".job-description"],
    company:  [".jdCompName", ".comp-name"],
    inject:   [".apply-btn", ".jdApplyBtn", ".apply-button"],
  },
  "shine.com": {
    title:    [".job-title h1", "h1"],
    desc:     [".job-description", ".jd-desc"],
    company:  [".company-name"],
    inject:   [".apply-job-btn", ".btn-apply"],
  },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function getSiteKey() {
  const host = window.location.hostname;
  for (const key of Object.keys(SITES)) {
    if (host.includes(key)) return key;
  }
  return null;
}

function queryFirst(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el && el.innerText.trim()) return el;
    } catch { /* invalid selector, skip */ }
  }
  return null;
}

function extractJobText(siteKey) {
  const cfg     = SITES[siteKey];
  const titleEl = queryFirst(cfg.title);
  const descEl  = queryFirst(cfg.desc);
  const compEl  = queryFirst(cfg.company);

  const title   = titleEl ? titleEl.innerText.trim() : "";
  const desc    = descEl  ? descEl.innerText.trim()  : "";
  const company = compEl  ? compEl.innerText.trim()  : "";

  if (!title && !desc) return null;
  return `Job Title: ${title}\nCompany: ${company}\n\nJob Description:\n${desc}`
         .substring(0, 3000);
}

function findInjectTarget(siteKey) {
  const cfg = SITES[siteKey];
  for (const sel of cfg.inject) {
    try {
      const el = document.querySelector(sel);
      if (el) return el;
    } catch { /* skip */ }
  }
  return null;
}

// ── Badge rendering ────────────────────────────────────────────────────────────
function removeBadge() {
  const old = document.getElementById("ts-job-badge");
  if (old) old.remove();
}

function injectCheckingBadge() {
  removeBadge();
  const badge = document.createElement("div");
  badge.id = "ts-job-badge";
  badge.innerHTML = `
    <div class="ts-jb-inner ts-jb-checking">
      <div class="ts-jb-spinner"></div>
      <span class="ts-jb-text">TruthShield AI checking this job for fraud...</span>
    </div>`;
  insertBadge(badge);
}

function injectResultBadge(result) {
  removeBadge();
  if (!result || result.error) return;

  const verdict = (result.verdict || "uncertain").toLowerCase();
  const isFake  = ["fake","suspicious"].includes(verdict);
  const isReal  = verdict === "real";
  const conf    = result.confidence_score
                  ? `${Number(result.confidence_score).toFixed(0)}%` : "";
  const risk    = result.risk_level ? result.risk_level.toUpperCase() : "";
  const scam    = (result.scam_type || "").replace(/_/g," ");
  const expl    = result.explanation
                  ? result.explanation.substring(0, 120) + "..." : "";

  const cls     = isFake ? "ts-jb-fake" : isReal ? "ts-jb-real" : "ts-jb-uncertain";
  const icon    = isFake ? "✕" : isReal ? "✓" : "?";
  const label   = isFake ? "FRAUD RISK DETECTED"
                : isReal ? "APPEARS LEGITIMATE"
                :          "VERIFY BEFORE APPLYING";

  const badge = document.createElement("div");
  badge.id = "ts-job-badge";
  badge.innerHTML = `
    <div class="ts-jb-inner ${cls}">
      <span class="ts-jb-icon">${icon}</span>
      <div class="ts-jb-content">
        <span class="ts-jb-label">${label}</span>
        ${conf ? `<span class="ts-jb-meta">Confidence: ${conf}</span>` : ""}
        ${risk && risk !== "LOW" ? `<span class="ts-jb-meta">Risk: ${risk}</span>` : ""}
        ${scam && !["unknown","legitimate",""].includes(scam)
               ? `<span class="ts-jb-meta">Type: ${esc(scam)}</span>` : ""}
        ${expl ? `<span class="ts-jb-expl">${esc(expl)}</span>` : ""}
      </div>
      <a class="ts-jb-link" href="http://localhost:5173" target="_blank">Full report</a>
      <button class="ts-jb-close" onclick="document.getElementById('ts-job-badge').remove()">✕</button>
    </div>`;
  insertBadge(badge);
}

function insertBadge(badge) {
  const siteKey = getSiteKey();
  if (!siteKey) return;

  const target = findInjectTarget(siteKey);
  if (target) {
    // Insert BEFORE the apply button
    target.parentNode.insertBefore(badge, target);
    return;
  }
  // Fallback: insert after H1
  const h1 = document.querySelector("h1");
  if (h1 && h1.parentNode) {
    h1.parentNode.insertBefore(badge, h1.nextSibling);
    return;
  }
  // Last resort: top of body
  document.body.insertBefore(badge, document.body.firstChild);
}

// ── Main scan logic ────────────────────────────────────────────────────────────
let scanDone = false;

async function runScan() {
  if (scanDone) return;

  const siteKey = getSiteKey();
  if (!siteKey) return;

  // Wait for page to fully render (LinkedIn is slow)
  await sleep(2500);

  const text = extractJobText(siteKey);
  if (!text || text.trim().length < 60) {
    // Retry once more after longer wait
    await sleep(3000);
    const text2 = extractJobText(siteKey);
    if (!text2 || text2.trim().length < 60) return;
  }

  scanDone = true;
  const finalText = extractJobText(siteKey);
  console.log("[TruthShield] Scanning job:", finalText.substring(0, 100));

  injectCheckingBadge();

  const result = await browser.runtime.sendMessage({
    type:         "ANALYZE_TEXT_DIRECT",
    text:         finalText,
    analysisType: "fake_job",
  });

  console.log("[TruthShield] Job scan result:", result);
  injectResultBadge(result);
}

// ── SPA navigation (LinkedIn changes URL without page reload) ─────────────────
let lastHref = location.href;

function watchNavigation() {
  new MutationObserver(() => {
    if (location.href !== lastHref) {
      lastHref  = location.href;
      scanDone  = false;
      removeBadge();
      runScan();
    }
  }).observe(document.body, { childList: true, subtree: true });
}

// ── Kick off ───────────────────────────────────────────────────────────────────
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => { runScan(); watchNavigation(); });
} else {
  runScan();
  watchNavigation();
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function esc(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
