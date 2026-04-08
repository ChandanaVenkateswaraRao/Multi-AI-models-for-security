// ── State ─────────────────────────────────────────────────────────────────────
let activeFeature = "fake_news";
let isLoading     = false;

// ── On load ───────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  setupTabs();
  setupFeatureButtons();
  setupTextarea();
  setupSubmit();
  setupSettings();
  await loadSettings();
  await loadHistory();
});

// ── Tabs ──────────────────────────────────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");

      if (btn.dataset.tab === "history") loadHistory();
    });
  });

  // Settings gear button → jump to settings tab
  document.getElementById("settings-btn").addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    document.querySelector('[data-tab="settings"]').classList.add("active");
    document.getElementById("tab-settings").classList.add("active");
  });
}

// ── Feature buttons ───────────────────────────────────────────────────────────
const HINTS = {
  fake_news:   "Paste news article, claim, headline, or social media post",
  hate_speech: "Paste comment, message, or any text to check for harmful content",
  fake_job:    "Paste the full job posting — title, description, salary, contact info",
};

function setupFeatureButtons() {
  document.querySelectorAll(".feat-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".feat-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeFeature = btn.dataset.type;
      document.getElementById("analyze-hint").textContent = HINTS[activeFeature];
      clearResult();
    });
  });
}

// ── Textarea ──────────────────────────────────────────────────────────────────
function setupTextarea() {
  const ta  = document.getElementById("input-text");
  const cnt = document.getElementById("char-count");

  ta.addEventListener("input", () => {
    cnt.textContent = `${ta.value.length} chars`;
  });

  document.getElementById("clear-btn").addEventListener("click", () => {
    ta.value = "";
    cnt.textContent = "0 chars";
    clearResult();
  });
}

// ── Submit ────────────────────────────────────────────────────────────────────
function setupSubmit() {
  document.getElementById("submit-btn").addEventListener("click", async () => {
    const text = document.getElementById("input-text").value.trim();
    if (!text || text.length < 5) {
      showError("Please enter at least 5 characters.");
      return;
    }
    if (isLoading) return;

    setLoading(true, "Sending...");
    clearResult();

    // Step 1: POST to server — get analysisId immediately
    // Step 2: background.js polls until completed (same as web app)
    // This can take 10–30 seconds — keep spinner showing
    setLoading(true, "Analyzing with AI...");

    const result = await browser.runtime.sendMessage({
      type:         "ANALYZE_TEXT",
      text,
      analysisType: activeFeature,
    });

    setLoading(false);
    renderResult(result);
  });
}

// ── Render result ─────────────────────────────────────────────────────────────
function renderResult(result) {
  const area    = document.getElementById("result-area");
  const content = document.getElementById("result-content");

  area.style.display = "block";

  if (!result || result.error) {
    content.innerHTML = `
      <div class="verdict-box verdict-error">
        <span class="vdot"></span>
        <span class="verdict-label">${escHtml(result?.error || "Unknown error")}</span>
      </div>
      <p class="result-explanation">Make sure TruthShield server is running on localhost:5000 and you are logged in.</p>
    `;
    return;
  }

  const verdict = result.verdict || "uncertain";
  const cls     = `verdict-${["fake","harmful","suspicious","forged"].includes(verdict) ? "fake"
                  : verdict === "real" || verdict === "authentic" || verdict === "safe" ? "real"
                  : "uncertain"}`;

  const LABELS = {
    fake:"FAKE / MISINFORMATION", real:"REAL / CREDIBLE",
    uncertain:"UNCERTAIN", harmful:"HARMFUL CONTENT",
    safe:"SAFE", borderline:"BORDERLINE", suspicious:"SUSPICIOUS"
  };

  const conf    = result.confidence_score != null ? Number(result.confidence_score) : null;
  const barColor = cls === "verdict-fake" ? "#ff4e6a"
                 : cls === "verdict-real" ? "#3de8a0" : "#ffaa5f";

  let html = `
    <div class="verdict-box ${cls}">
      <span class="vdot"></span>
      <span class="verdict-label">${LABELS[verdict] || verdict.toUpperCase()}</span>
      ${conf !== null ? `<span class="verdict-score">${conf.toFixed(1)}%</span>` : ""}
    </div>
  `;

  if (conf !== null) {
    html += `
      <div class="result-bar-wrap">
        <div class="result-bar" style="width:${Math.min(100,conf)}%;background:${barColor}"></div>
      </div>
    `;
  }

  if (result.explanation) {
    html += `<p class="result-explanation">${escHtml(result.explanation)}</p>`;
  }

  const flags = result.red_flags || result.specific_phrases || [];
  if (flags.length > 0) {
    flags.slice(0, 3).forEach(f => {
      html += `<div class="result-flag"><span class="rflag-dot"></span>${escHtml(f)}</div>`;
    });
  }

  content.innerHTML = html;
}

// ── History ───────────────────────────────────────────────────────────────────
async function loadHistory() {
  const history = await browser.runtime.sendMessage({ type: "GET_HISTORY" });
  const list    = document.getElementById("history-list");

  if (!history || history.length === 0) {
    list.innerHTML = `<p class="empty-msg">No scans yet.<br>Right-click images or text to scan.</p>`;
    return;
  }

  const FEATURE_NAMES = {
    deepfake:   "Deepfake",
    fake_news:  "Fake news",
    hate_speech:"Hate speech",
    fake_job:   "Fake job",
  };

  list.innerHTML = history.map(item => {
    const verdict  = item.result?.verdict || "error";
    const hvClass  = ["fake","harmful","suspicious"].includes(verdict) ? "hv-fake"
                   : verdict === "real" || verdict === "safe" ? "hv-real"
                   : verdict === "uncertain" ? "hv-uncertain" : "hv-error";
    const vLabel   = verdict.toUpperCase();
    const preview  = item.text
                   ? item.text.substring(0, 60) + (item.text.length > 60 ? "…" : "")
                   : item.imgUrl
                   ? "Image: " + (item.imgUrl.substring(0,50) + "…")
                   : "—";
    const timeAgo  = formatTime(item.ts);

    return `
      <div class="history-item">
        <div class="hist-top">
          <span class="hist-feature">${FEATURE_NAMES[item.feature] || item.feature}</span>
          <span class="hist-verdict ${hvClass}">${vLabel}</span>
        </div>
        <p class="hist-text">${escHtml(preview)}</p>
        <p class="hist-time">${timeAgo}</p>
      </div>
    `;
  }).join("");

  document.getElementById("clear-hist-btn").onclick = async () => {
    await browser.runtime.sendMessage({ type: "CLEAR_HISTORY" });
    loadHistory();
  };
}

function formatTime(ts) {
  const diff = Date.now() - ts;
  if (diff < 60000)  return "just now";
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return new Date(ts).toLocaleDateString();
}

// ── Settings ──────────────────────────────────────────────────────────────────
async function loadSettings() {
  const { apiUrl, token } = await browser.storage.sync.get({
    apiUrl: "http://localhost:5000/api",
    token:  ""
  });
  document.getElementById("api-url").value   = apiUrl;
  document.getElementById("jwt-token").value = token;
}

function setupSettings() {
  document.getElementById("save-btn").addEventListener("click", async () => {
    const apiUrl = document.getElementById("api-url").value.trim();
    const token  = document.getElementById("jwt-token").value.trim();
    await browser.storage.sync.set({ apiUrl, token });

    const status = document.getElementById("save-status");
    status.style.display = "block";
    setTimeout(() => { status.style.display = "none"; }, 2000);
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function setLoading(val, msg = "Analyzing...") {
  isLoading = val;
  const btn     = document.getElementById("submit-btn");
  const btnText = document.getElementById("btn-text");
  const spinner = document.getElementById("spinner");
  btn.disabled          = val;
  btnText.textContent   = val ? msg : "Analyze →";
  spinner.style.display = val ? "inline-block" : "none";
}

function clearResult() {
  document.getElementById("result-area").style.display = "none";
  document.getElementById("result-content").innerHTML  = "";
}

function showError(msg) {
  document.getElementById("result-area").style.display = "block";
  document.getElementById("result-content").innerHTML  = `
    <div class="verdict-box verdict-error">
      <span class="vdot"></span>
      <span class="verdict-label">${escHtml(msg)}</span>
    </div>
  `;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ── Phase 2: Scan page button ──────────────────────────────────────────────
async function setupScanPageButton() {
  const btn   = document.getElementById("scan-page-btn");
  const badge = document.getElementById("scan-badge");
  if (!btn) return;

  // Get image count from active tab
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]) {
      const resp = await browser.tabs.sendMessage(tabs[0].id, { type: "GET_IMAGE_COUNT" });
      const count = resp?.count || 0;
      if (count > 0) {
        badge.textContent  = count;
        badge.style.display = "inline-block";
        btn.title = `${count} scannable images found on this page`;
      }
    }
  } catch { /* content script may not be ready */ }

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    btn.textContent = "Scanning... check page for results";
    await browser.runtime.sendMessage({ type: "BATCH_SCAN_ACTIVE_TAB" });
    btn.disabled = false;
    btn.innerHTML = `<span class="scan-icon">✓</span> Scan sent — check the page`;
  });
}

// Call on load
document.addEventListener("DOMContentLoaded", async () => {
  await setupScanPageButton();
});
