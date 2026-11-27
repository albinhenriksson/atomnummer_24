const STANDARD_HA = "http://10.10.10.200";

const $ = (id) => document.getElementById(id);
const status = (text, klass) => {
  $("status").textContent = text;
  $("status").className = klass;
};

const { haUrl = STANDARD_HA, token = "" } = await chrome.storage.local.get(["haUrl", "token"]);
$("haUrl").value = haUrl;
$("token").value = token;

function lasFalt() {
  let url;
  try {
    url = new URL($("haUrl").value.trim() || STANDARD_HA);
  } catch {
    throw new Error("Ogiltig URL för Home Assistant.");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("URL:en måste börja med http:// eller https://");
  const token = $("token").value.trim();
  if (!token) throw new Error("Token saknas.");
  return { haUrl: url.origin, token };
}

// permissions.request måste anropas direkt i klickhanteraren (user gesture),
// innan några await. Standardadressen täcks redan av host_permissions.
function begarAtkomst(origin) {
  return origin === STANDARD_HA
    ? Promise.resolve(true)
    : chrome.permissions.request({ origins: [`${origin}/*`] });
}

$("spara").addEventListener("click", async () => {
  let falt;
  try {
    falt = lasFalt();
  } catch (fel) {
    return status(fel.message, "fel");
  }
  const fatt = await begarAtkomst(falt.haUrl);
  if (!fatt) return status(`Fick ingen behörighet för ${falt.haUrl}.`, "fel");
  await chrome.storage.local.set(falt);
  $("haUrl").value = falt.haUrl;
  status("Sparat.", "ok");
});

$("testa").addEventListener("click", async () => {
  let falt;
  try {
    falt = lasFalt();
  } catch (fel) {
    return status(fel.message, "fel");
  }
  const fatt = await begarAtkomst(falt.haUrl);
  if (!fatt) return status(`Fick ingen behörighet för ${falt.haUrl}.`, "fel");
  status("Testar …", "");
  try {
    const svar = await fetch(`${falt.haUrl}/api/`, {
      headers: { Authorization: `Bearer ${falt.token}` },
    });
    const text = await svar.text();
    if (!svar.ok) throw new Error(`HTTP ${svar.status}: ${text.slice(0, 200)}`);
    status(`${falt.haUrl} svarar: ${text}`, "ok");
  } catch (fel) {
    status(`${fel.message}`, "fel");
  }
});
