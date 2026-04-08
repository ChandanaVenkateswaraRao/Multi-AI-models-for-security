// TruthShield AI — content.js (Phase 1 + Phase 2 unified)

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 1 — Overlay result panel
// ═══════════════════════════════════════════════════════════════════════════
let panel = null;

function getPanel() {
  if (panel && document.body.contains(panel)) return panel;
  panel = document.createElement("div");
  panel.id = "truthshield-panel";
  panel.innerHTML = `
    <div class="ts-header">
      <div class="ts-logo">
        <span class="ts-shield">◈</span>
        <span class="ts-brand">TruthShield AI</span>
      </div>
      <button class="ts-close" id="ts-close-btn">✕</button>
    </div>
    <div class="ts-body">
      <div class="ts-loading" id="ts-loading">
        <div class="ts-spinner"></div>
        <p class="ts-loading-text" id="ts-loading-text">Analyzing...</p>
      </div>
      <div id="ts-result" style="display:none"></div>
    </div>`;
  document.body.appendChild(panel);
  panel.querySelector("#ts-close-btn").onclick = () => panel.style.display = "none";
  return panel;
}

function showLoading(message) {
  const p = getPanel();
  p.style.display = "flex";
  p.querySelector("#ts-loading").style.display = "flex";
  p.querySelector("#ts-result").style.display  = "none";
  p.querySelector("#ts-loading-text").textContent = message;
}

function showResult(feature, result) {
  const p = getPanel();
  p.style.display = "flex";
  p.querySelector("#ts-loading").style.display = "none";
  const el = p.querySelector("#ts-result");
  el.style.display = "block";
  el.innerHTML = buildResultHTML(feature, result);
}

function buildResultHTML(feature, result) {
  if (!result || result.error) {
    return `<div class="ts-verdict ts-error">
              <span class="ts-dot"></span>
              <span>Error: ${esc(result?.error || "No response from server")}</span>
            </div>
            <p class="ts-tip">Make sure TruthShield is running on localhost:5000</p>`;
  }

  const MAP = {
    fake:       { cls:"ts-fake",      label:"FAKE / HARMFUL"  },
    harmful:    { cls:"ts-fake",      label:"HARMFUL"         },
    suspicious: { cls:"ts-uncertain", label:"SUSPICIOUS"      },
    forged:     { cls:"ts-fake",      label:"FORGED"          },
    real:       { cls:"ts-real",      label:"REAL / SAFE"     },
    authentic:  { cls:"ts-real",      label:"AUTHENTIC"       },
    safe:       { cls:"ts-real",      label:"SAFE"            },
    uncertain:  { cls:"ts-uncertain", label:"UNCERTAIN"       },
    borderline: { cls:"ts-uncertain", label:"BORDERLINE"      },
  };

  const verdict = (result.verdict || "uncertain").toLowerCase();
  const vm      = MAP[verdict] || MAP.uncertain;
  const conf    = result.confidence_score != null
                  ? Number(result.confidence_score).toFixed(1) + "%" : null;

  const FLABELS = {
    deepfake:"Deepfake detection", fake_news:"Fake news check",
    hate_speech:"Hate speech check", fake_job:"Job fraud check",
  };

  let html = `<p class="ts-feature-label">${FLABELS[feature] || feature}</p>
    <div class="ts-verdict ${vm.cls}">
      <span class="ts-dot"></span>
      <span class="ts-verdict-text">${vm.label}</span>
      ${conf ? `<span class="ts-conf">${conf}</span>` : ""}
    </div>`;

  if (result.confidence_score != null) {
    const pct = Math.min(100, Number(result.confidence_score));
    html += `<div class="ts-bar-wrap">
               <div class="ts-bar-fill ${vm.cls}-bar" style="width:${pct}%"></div>
             </div>`;
  }

  if (result.explanation) {
    html += `<p class="ts-explanation">${esc(result.explanation)}</p>`;
  }

  const flags = result.red_flags || result.specific_phrases || result.indicators || [];
  flags.slice(0, 3).forEach(f => {
    html += `<div class="ts-flag"><span class="ts-flag-dot"></span>${esc(f)}</div>`;
  });

  if (result.risk_level) {
    html += `<div class="ts-meta"><span>Risk</span><span class="ts-meta-val">${esc(result.risk_level.toUpperCase())}</span></div>`;
  }
  if (result.severity && result.severity !== "none") {
    html += `<div class="ts-meta"><span>Severity</span><span class="ts-meta-val">${esc(result.severity.toUpperCase())}</span></div>`;
  }
  if (result.heatmap_path && result.heatmap_path.startsWith("data:")) {
    html += `<p class="ts-heatmap-label">GradCAM heatmap</p>
             <img class="ts-heatmap" src="${result.heatmap_path}" alt="heatmap"/>`;
  }
  html += `<a class="ts-open-btn" href="http://localhost:5173" target="_blank">Open full dashboard →</a>`;
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 2A — Hover badge on images
// ═══════════════════════════════════════════════════════════════════════════
const imgResults = new Map(); // src → result

function attachHoverBadges() {
  document.querySelectorAll("img").forEach(img => {
    if (img.dataset.tsAttached) return;
    const w = img.naturalWidth  || img.width  || img.offsetWidth;
    const h = img.naturalHeight || img.height || img.offsetHeight;
    if (w < 80 || h < 80) return;
    if (!img.src || !img.src.startsWith("http")) return;

    img.dataset.tsAttached = "1";
    img.addEventListener("mouseenter", () => showImgBadge(img));
    img.addEventListener("mouseleave", () => hideImgBadge(img));
  });
}

function showImgBadge(img) {
  hideImgBadge(img);

  const badge = document.createElement("div");
  badge.className = "ts-hover-badge";
  badge.dataset.forImg = img.src;

  const cached = imgResults.get(img.src);
  if (cached) {
    renderBadgeResult(badge, cached);
  } else {
    badge.classList.add("ts-hb-unscan");
    badge.innerHTML = `<span class="ts-hb-icon">◈</span><span class="ts-hb-label">Scan image</span>`;
    badge.style.cursor = "pointer";
    badge.addEventListener("click", async e => {
      e.preventDefault();
      e.stopPropagation();
      badge.className = "ts-hover-badge ts-hb-checking";
      badge.innerHTML = `<span class="ts-hb-spinner"></span><span class="ts-hb-label">Scanning...</span>`;

      const result = await browser.runtime.sendMessage({ type:"SCAN_IMAGE_URL", imgUrl: img.src });
      if (result) {
        imgResults.set(img.src, result);
        renderBadgeResult(badge, result);
        applyImageBorder(img, result);
      } else {
        badge.innerHTML = `<span class="ts-hb-icon">!</span><span class="ts-hb-label">Failed</span>`;
      }
    });
  }

  // Position fixed over the image top-left
  const rect = img.getBoundingClientRect();
  badge.style.cssText += `position:fixed;top:${rect.top+6}px;left:${rect.left+6}px;z-index:2147483646;`;
  document.body.appendChild(badge);
  img._tsBadge = badge;
}

function renderBadgeResult(badge, result) {
  if (result.error) {
    badge.className = "ts-hover-badge ts-hb-unscan";
    badge.innerHTML = `<span class="ts-hb-icon">!</span><span class="ts-hb-label">Error</span>`;
    return;
  }
  const verdict = (result.verdict || "uncertain").toLowerCase();
  const isFake  = ["fake","harmful","suspicious","forged"].includes(verdict);
  const isReal  = ["real","authentic","safe"].includes(verdict);
  const conf    = result.confidence_score ? Number(result.confidence_score).toFixed(0)+"%" : "";

  badge.className = `ts-hover-badge ${isFake ? "ts-hb-fake" : isReal ? "ts-hb-real" : "ts-hb-uncertain"}`;
  badge.innerHTML = `
    <span class="ts-hb-icon">${isFake ? "✕" : isReal ? "✓" : "?"}</span>
    <span class="ts-hb-label">${isFake ? "FAKE" : isReal ? "REAL" : "UNCERTAIN"}</span>
    ${conf ? `<span class="ts-hb-conf">${conf}</span>` : ""}`;
  badge.style.cursor = "default";
}

function hideImgBadge(img) {
  if (img._tsBadge) {
    img._tsBadge.remove();
    img._tsBadge = null;
  }
}

function applyImageBorder(img, result) {
  const verdict = (result.verdict || "").toLowerCase();
  const isFake  = ["fake","harmful","suspicious","forged"].includes(verdict);
  const isReal  = ["real","authentic","safe"].includes(verdict);
  img.style.outline      = `3px solid ${isFake ? "#ff4e6a" : isReal ? "#3de8a0" : "#ffaa5f"}`;
  img.style.outlineOffset = "2px";
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 2B — Article credibility ribbon
// ═══════════════════════════════════════════════════════════════════════════
let ribbonDone = false;

async function checkArticleCredibility() {
  if (ribbonDone) return;

  // Find article container
  const articleEl = document.querySelector(
    "article, [role='article'], main article, .article-body, " +
    ".post-content, .entry-content, .story-body, .article-content"
  );
  if (!articleEl) return;

  const h1 = document.querySelector("h1");
  if (!h1) return;

  const title = h1.innerText.trim();
  const paras = Array.from(articleEl.querySelectorAll("p"))
    .slice(0, 5)
    .map(p => p.innerText.trim())
    .filter(t => t.length > 40)
    .join(" ");

  const combined = `${title}\n\n${paras}`.substring(0, 3000);
  if (combined.length < 100) return;

  ribbonDone = true;

  // Show "checking" ribbon
  const ribbon = document.createElement("div");
  ribbon.id = "ts-article-ribbon";
  ribbon.className = "ts-ribbon ts-ribbon-checking";
  ribbon.innerHTML = `
    <div class="ts-ribbon-inner">
      <span class="ts-ribbon-icon">◈</span>
      <span class="ts-ribbon-text">TruthShield AI is verifying this article...</span>
      <div class="ts-ribbon-spinner"></div>
      <button class="ts-ribbon-close" id="ts-rib-close">✕</button>
    </div>`;
  articleEl.parentNode.insertBefore(ribbon, articleEl);
  ribbon.querySelector("#ts-rib-close").onclick = () => ribbon.remove();

  const result = await browser.runtime.sendMessage({
    type: "ANALYZE_TEXT_DIRECT",
    text: combined,
    analysisType: "fake_news",
  });

  if (!result || result.error) {
    ribbon.remove();
    ribbonDone = false;
    return;
  }

  const verdict = (result.verdict || "uncertain").toLowerCase();
  const isFake  = verdict === "fake";
  const isReal  = verdict === "real";
  const conf    = result.confidence_score ? Number(result.confidence_score).toFixed(0)+"%" : "";

  const LABELS  = { fake:"Likely Misinformation", real:"Appears Credible", uncertain:"Credibility Uncertain" };
  const cls     = isFake ? "ts-ribbon-fake" : isReal ? "ts-ribbon-real" : "ts-ribbon-uncertain";
  const icon    = isFake ? "✕" : isReal ? "✓" : "?";

  ribbon.className = `ts-ribbon ${cls}`;
  ribbon.innerHTML = `
    <div class="ts-ribbon-inner">
      <span class="ts-ribbon-icon">${icon}</span>
      <div class="ts-ribbon-content">
        <span class="ts-ribbon-verdict">${LABELS[verdict] || "Uncertain"}</span>
        ${conf ? `<span class="ts-ribbon-conf">${conf} confidence</span>` : ""}
        ${result.explanation
          ? `<span class="ts-ribbon-expl">${esc(result.explanation.substring(0,140))}...</span>`
          : ""}
      </div>
      <a class="ts-ribbon-link" href="http://localhost:5173" target="_blank">Full report →</a>
      <button class="ts-ribbon-close" id="ts-rib-close2">✕</button>
    </div>`;
  ribbon.querySelector("#ts-rib-close2").onclick = () => ribbon.remove();
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 2C — Batch image scan
// ═══════════════════════════════════════════════════════════════════════════
function getScannableImages() {
  return Array.from(document.querySelectorAll("img"))
    .filter(img => {
      const w = img.naturalWidth  || img.offsetWidth;
      const h = img.naturalHeight || img.offsetHeight;
      return w >= 100 && h >= 100 && img.src && img.src.startsWith("http");
    })
    .slice(0, 10);
}

async function batchScanImages() {
  const imgs = getScannableImages();
  if (!imgs.length) {
    showResult("deepfake", { verdict:"uncertain", explanation:"No scannable images found on this page.", confidence_score:null });
    return;
  }

  showLoading(`Scanning ${imgs.length} images... (0/${imgs.length})`);

  let done = 0, fakes = 0;
  for (const img of imgs) {
    const lt = document.getElementById("ts-loading-text");
    if (lt) lt.textContent = `Scanning images... (${done}/${imgs.length})`;

    const result = await browser.runtime.sendMessage({ type:"SCAN_IMAGE_URL", imgUrl: img.src });
    if (result && !result.error) {
      imgResults.set(img.src, result);
      applyImageBorder(img, result);
      const v = (result.verdict||"").toLowerCase();
      if (["fake","harmful","suspicious","forged"].includes(v)) fakes++;
    }
    done++;
  }

  showResult("deepfake", {
    verdict: fakes > 0 ? "fake" : "real",
    confidence_score: null,
    explanation: `Scanned ${done} image${done!==1?"s":""}. ` +
                 `${fakes} deepfake${fakes!==1?"s":""} detected on this page.`,
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// Message listener
// ═══════════════════════════════════════════════════════════════════════════
browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "SHOW_LOADING")      { showLoading(msg.message); return; }
  if (msg.type === "SHOW_RESULT")       { showResult(msg.feature, msg.result); return; }
  if (msg.type === "BATCH_SCAN_IMAGES") { batchScanImages(); return; }
  if (msg.type === "GET_IMAGE_COUNT")   { return Promise.resolve({ count: getScannableImages().length }); }
});

// ═══════════════════════════════════════════════════════════════════════════
// Init
// ═══════════════════════════════════════════════════════════════════════════
function init() {
  attachHoverBadges();

  // Only run article ribbon on non-job-site pages
  const host = window.location.hostname;
  const isJobSite = ["linkedin.com","naukri.com","indeed.com","foundit.in","shine.com","monster.com"]
                    .some(s => host.includes(s));
  if (!isJobSite) {
    setTimeout(checkArticleCredibility, 1500);
  }

  // Report image count to background for toolbar badge
  browser.runtime.sendMessage({ type:"PAGE_IMAGE_COUNT", count: getScannableImages().length })
    .catch(() => {});

  // Watch for new images (SPAs)
  new MutationObserver(() => attachHoverBadges())
    .observe(document.body, { childList:true, subtree:true });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();

// Helpers
function esc(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
