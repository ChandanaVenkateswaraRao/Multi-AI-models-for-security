// TruthShield AI — background.js (unified, Phase 1 + Phase 2)

const DEFAULT_API = "http://localhost:5000/api";

async function getConfig() {
  return browser.storage.sync.get({ apiUrl: DEFAULT_API, token: "" });
}

// ── Context menus ─────────────────────────────────────────────────────────────
browser.runtime.onInstalled.addListener(() => {
  browser.contextMenus.create({ id:"scan-image",      title:"TruthShield: Check image for deepfake",      contexts:["image"]     });
  browser.contextMenus.create({ id:"scan-text-news",  title:"TruthShield: Verify this claim (fake news)", contexts:["selection"] });
  browser.contextMenus.create({ id:"scan-text-hate",  title:"TruthShield: Check for hate speech",         contexts:["selection"] });
  browser.contextMenus.create({ id:"scan-text-job",   title:"TruthShield: Check for fake job posting",    contexts:["selection"] });
});

browser.contextMenus.onClicked.addListener(async (info, tab) => {
  const { apiUrl, token } = await getConfig();
  if (info.menuItemId === "scan-image") {
    await sendToTab(tab.id, { type:"SHOW_LOADING", message:"Scanning image for deepfakes..." });
    const result = await scanImageUrl(info.srcUrl, apiUrl, token);
    await sendToTab(tab.id, { type:"SHOW_RESULT", feature:"deepfake", result });
    await saveHistory({ feature:"deepfake", url:tab.url, imgUrl:info.srcUrl, result, ts:Date.now() });
  }
  if (info.menuItemId === "scan-text-news") {
    await sendToTab(tab.id, { type:"SHOW_LOADING", message:"Checking for misinformation..." });
    const result = await analyzeText(info.selectionText, "fake_news", apiUrl, token);
    await sendToTab(tab.id, { type:"SHOW_RESULT", feature:"fake_news", result });
    await saveHistory({ feature:"fake_news", url:tab.url, text:info.selectionText.substring(0,200), result, ts:Date.now() });
  }
  if (info.menuItemId === "scan-text-hate") {
    await sendToTab(tab.id, { type:"SHOW_LOADING", message:"Analyzing for hate speech..." });
    const result = await analyzeText(info.selectionText, "hate_speech", apiUrl, token);
    await sendToTab(tab.id, { type:"SHOW_RESULT", feature:"hate_speech", result });
    await saveHistory({ feature:"hate_speech", url:tab.url, text:info.selectionText.substring(0,200), result, ts:Date.now() });
  }
  if (info.menuItemId === "scan-text-job") {
    await sendToTab(tab.id, { type:"SHOW_LOADING", message:"Checking job posting for fraud..." });
    const result = await analyzeText(info.selectionText, "fake_job", apiUrl, token);
    await sendToTab(tab.id, { type:"SHOW_RESULT", feature:"fake_job", result });
    await saveHistory({ feature:"fake_job", url:tab.url, text:info.selectionText.substring(0,200), result, ts:Date.now() });
  }
});

// ── SINGLE unified message listener ──────────────────────────────────────────
browser.runtime.onMessage.addListener((msg, sender) => {
  return handleMessage(msg, sender);
});

async function handleMessage(msg, sender) {
  const { apiUrl, token } = await getConfig();

  // ── Phase 1: popup text analysis ──────────────────────────────────────────
  if (msg.type === "ANALYZE_TEXT") {
    return analyzeText(msg.text, msg.analysisType, apiUrl, token);
  }

  // ── Phase 1: history ──────────────────────────────────────────────────────
  if (msg.type === "GET_HISTORY") {
    const { history = [] } = await browser.storage.local.get({ history: [] });
    return history;
  }
  if (msg.type === "CLEAR_HISTORY") {
    await browser.storage.local.set({ history: [] });
    return { ok: true };
  }

  // ── Phase 2: image scan (hover badge + batch) ─────────────────────────────
  if (msg.type === "SCAN_IMAGE_URL") {
    return scanImageUrl(msg.imgUrl, apiUrl, token);
  }

  // ── Phase 2: direct text analysis (article ribbon + job scanner) ──────────
  if (msg.type === "ANALYZE_TEXT_DIRECT") {
    return analyzeText(msg.text, msg.analysisType, apiUrl, token);
  }

  // ── Phase 2: image count badge from content script ────────────────────────
  if (msg.type === "PAGE_IMAGE_COUNT") {
    const tabId = sender?.tab?.id;
    if (tabId) {
      const count = msg.count || 0;
      browser.browserAction.setBadgeText({ text: count > 0 ? String(count) : "", tabId });
      browser.browserAction.setBadgeBackgroundColor({ color: "#7C6AFF", tabId });
    }
    return;
  }

  // ── Phase 2: popup requests image count of active tab ────────────────────
  if (msg.type === "GET_IMAGE_COUNT_FROM_TAB") {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) {
        const resp = await browser.tabs.sendMessage(tabs[0].id, { type: "GET_IMAGE_COUNT" });
        return { count: resp?.count || 0 };
      }
    } catch { return { count: 0 }; }
  }

  // ── Phase 2: batch scan trigger from popup ────────────────────────────────
  if (msg.type === "BATCH_SCAN_ACTIVE_TAB") {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) await browser.tabs.sendMessage(tabs[0].id, { type: "BATCH_SCAN_IMAGES" });
    } catch(e) { console.error("[ts] batch scan error:", e); }
    return { ok: true };
  }
}

// ── Toolbar badge on tab switch ───────────────────────────────────────────────
browser.tabs.onActivated.addListener(({ tabId }) => updateBadge(tabId));
browser.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === "complete") updateBadge(tabId);
});

async function updateBadge(tabId) {
  try {
    const resp = await browser.tabs.sendMessage(tabId, { type: "GET_IMAGE_COUNT" });
    const count = resp?.count || 0;
    browser.browserAction.setBadgeText({ text: count > 0 ? String(count) : "", tabId });
    browser.browserAction.setBadgeBackgroundColor({ color: "#7C6AFF", tabId });
  } catch {
    browser.browserAction.setBadgeText({ text: "", tabId });
  }
}

// ── API: analyze text → POST → poll → return result ──────────────────────────
async function analyzeText(text, analysisType, apiUrl, token) {
  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const resp = await fetch(`${apiUrl}/analyze/text`, {
      method: "POST", headers,
      body: JSON.stringify({ text, analysisType }),
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.message || `Server error ${resp.status}`);
    }

    const body = await resp.json();
    if (body.analysisId) return pollResult(body.analysisId, apiUrl, token);
    return body;

  } catch (err) {
    return { error: err.message };
  }
}

// ── API: scan image URL → upload → poll → return result ───────────────────────
async function scanImageUrl(imgUrl, apiUrl, token) {
  try {
    const imgResp = await fetch(imgUrl);
    if (!imgResp.ok) throw new Error("Could not fetch image");
    const blob = await imgResp.blob();

    const form = new FormData();
    const ext  = blob.type === "image/png" ? "png" : "jpg";
    form.append("file", blob, `image.${ext}`);
    form.append("media_type", "image");
    form.append("mode", "api");

    const headers = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const uploadResp = await fetch(`${apiUrl}/upload`, { method:"POST", headers, body:form });
    if (!uploadResp.ok) {
      const err = await uploadResp.json().catch(() => ({}));
      throw new Error(err.message || `Server error ${uploadResp.status}`);
    }
    const { analysisId } = await uploadResp.json();
    return pollResult(analysisId, apiUrl, token);

  } catch (err) {
    return { error: err.message };
  }
}

// ── Poll until completed/failed ───────────────────────────────────────────────
async function pollResult(analysisId, apiUrl, token, maxAttempts = 40) {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  for (let i = 0; i < maxAttempts; i++) {
    await sleep(2500);
    try {
      const resp = await fetch(`${apiUrl}/analysis/${analysisId}`, { headers });
      if (!resp.ok) continue;
      const data = await resp.json();
      if (data.status === "completed") return data.result;
      if (data.status === "failed")    return { error: "Analysis failed on server" };
    } catch { continue; }
  }
  return { error: "Timed out — please try again" };
}

// ── History ───────────────────────────────────────────────────────────────────
async function saveHistory(entry) {
  const { history = [] } = await browser.storage.local.get({ history: [] });
  history.unshift(entry);
  await browser.storage.local.set({ history: history.slice(0, 20) });
}

async function sendToTab(tabId, msg) {
  try { await browser.tabs.sendMessage(tabId, msg); }
  catch (e) { console.error("[ts] sendToTab:", e.message); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
