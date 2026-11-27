// titta_på_tv — service worker.
//
// Klick på ikonen (eller Alt+Shift+T) skickar fliken till script.apple_tv_spela
// i Home Assistant. Scriptet gör resten: YouTube-länkar → youtube://watch/<id>
// i YouTube-appen, .mp4/.m4v/.mov → AirPlay, allt annat → djuplänk.
// Videons nuvarande position skickas som `start`, så TV:n fortsätter där du är.
// Högerklick på en länk eller video → "Titta på TV" skickar just den.

export const STANDARD = {
  haUrl: "http://10.10.10.200",
  script: "apple_tv_spela",
};

const YOUTUBE = /^https?:\/\/(?:[a-z0-9-]+\.)?(?:youtube\.com|youtu\.be)\//i;
const DIREKT_VIDEO = /^https?:\/\/[^#]+\.(?:mp4|m4v|mov)(?:[?#]|$)/i;

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll(); // "Reload" i chrome://extensions får inte ge dubbletter
  chrome.contextMenus.create({
    id: "titta_pa_tv",
    title: "Titta på TV",
    contexts: ["link", "video"],
  });
  const { token } = await chrome.storage.local.get("token");
  if (!token) chrome.runtime.openOptionsPage();
});

chrome.action.onClicked.addListener((tab) => skickaFlik(tab));

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const url = info.linkUrl || info.srcUrl;
  if (url) skicka(url, tab?.id);
});

// ---------------------------------------------------------------------------

async function skickaFlik(tab) {
  let url = tab.url;

  // En injektion (några ms): hitta sidans huvudvideo, läs var den är och
  // vilken källa den har. YouTube: html5-main-video. Annars största <video>.
  const video = await kor(tab.id, () => {
    const v =
      document.querySelector("video.html5-main-video") ||
      [...document.querySelectorAll("video")].sort(
        (a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight,
      )[0];
    return v ? { src: v.currentSrc, t: Math.floor(v.currentTime) } : null;
  });

  // Riktig MP4-källa (inte blob:) utanför YouTube → låt Apple TV:n strömma den.
  if (video && !YOUTUBE.test(url) && DIREKT_VIDEO.test(video.src)) url = video.src;

  if (await skicka(url, tab.id, video?.t ?? 0)) {
    // Pausa i webbläsaren så det inte låter dubbelt.
    kor(tab.id, () => document.querySelectorAll("video, audio").forEach((m) => m.pause()));
  }
}

// start: sekunder in i videon. Under 5 s räknas som början och skickas inte.
async function skicka(url, tabId, start = 0) {
  if (!url) {
    badge(tabId, "FEL", "#b00020", "titta_på_tv: fliken har ingen URL jag kommer åt", 8000);
    return false;
  }
  const { haUrl = STANDARD.haUrl, token } = await chrome.storage.local.get(["haUrl", "token"]);
  if (!token) {
    chrome.runtime.openOptionsPage();
    return false;
  }

  badge(tabId, "…", "#555555");
  try {
    const svar = await fetch(`${haUrl}/api/services/script/${STANDARD.script}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(start > 5 ? { url, start } : { url }),
    });
    if (!svar.ok) {
      throw new Error(`HTTP ${svar.status}: ${(await svar.text()).slice(0, 200)}`);
    }
    badge(tabId, "OK", "#1b5e20", `titta_på_tv: skickade ${url}`);
    return true;
  } catch (fel) {
    console.error("titta_på_tv:", fel);
    badge(tabId, "FEL", "#b00020", `titta_på_tv: ${fel.message}`, 8000);
    return false;
  }
}

// Kör en funktion i fliken. Returnerar null på sidor där det inte går
// (chrome://, Web Store, PDF-visaren …).
async function kor(tabId, func) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func });
    return result ?? null;
  } catch {
    return null;
  }
}

// Text + färg, så det aldrig är färgen ensam som bär betydelsen.
function badge(tabId, text, farg, titel = "titta_på_tv", ms = 3000) {
  const mal = tabId ? { tabId } : {};
  chrome.action.setBadgeBackgroundColor({ ...mal, color: farg });
  chrome.action.setBadgeTextColor?.({ ...mal, color: "#ffffff" });
  chrome.action.setBadgeText({ ...mal, text });
  chrome.action.setTitle({ ...mal, title: titel });
  if (text !== "…") {
    setTimeout(() => {
      chrome.action.setBadgeText({ ...mal, text: "" });
      chrome.action.setTitle({ ...mal, title: "titta_på_tv" });
    }, ms);
  }
}
