// Hämtar korsdomän-stilmallar åt content.js. Content scripts får inte läsa
// cssRules i en främmande stilmall (CORS). Service workern får hämta dem
// tack vare host_permissions.
//
// Härdning: bara http(s), aldrig localhost/LAN (sidan bestämmer URL:en och
// ska inte kunna peka oss mot din router), bara text/css, max 5 MB, inga cookies.

const PRIVAT = /^(localhost|.*\.local|.*\.lan|.*\.internal|.*\.home\.arpa|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:|\[?fe80:)/i;
const MAX = 5 * 1024 * 1024;

chrome.runtime.onMessage.addListener((msg, sender, svara) => {
  if (msg?.typ !== 'hämta-css' || typeof msg.url !== 'string') return;
  if (sender.id !== chrome.runtime.id) return;

  let url;
  try { url = new URL(msg.url); } catch { svara({ ok: false }); return; }
  if (!/^https?:$/.test(url.protocol) || PRIVAT.test(url.hostname)) {
    svara({ ok: false });
    return;
  }

  fetch(url, { credentials: 'omit', cache: 'force-cache', redirect: 'follow' })
    .then(async (r) => {
      const typ = r.headers.get('content-type') || '';
      if (!r.ok || !/text\/css/i.test(typ)) throw new Error('inte css');
      if (PRIVAT.test(new URL(r.url).hostname)) throw new Error('omdirigerad till LAN');
      const text = await r.text();
      if (text.length > MAX) throw new Error('för stor');
      svara({ ok: true, text });
    })
    .catch(() => svara({ ok: false }));

  return true; // asynkront svar
});
