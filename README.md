# atomnummer_24

Krom har atomnummer 24. Det här är mina Chromium-tillägg, alla laddade som
"Load unpacked" i developer mode direkt från den här klonen
(`~/Git/atomnummer_24`).

| Tillägg | Vad det gör |
|---------|-------------|
| [`titta_på_tv/`](titta_på_tv/) | Skickar videon i aktiv flik till Apple TV:n via Home Assistant |

## Installera ett tillägg

1. `chrome://extensions` → slå på **Developer mode**
2. **Load unpacked** → välj tilläggets katalog i den här klonen
3. Efter `git pull`: tryck ↻ på tillägget i `chrome://extensions`

Varje tillägg har en `key` i `manifest.json`. Den låser tilläggs-ID:t, så ID,
inställningar och lagrad data är desamma oavsett var klonen ligger. Den privata
nyckeln behövs bara för att packa `.crx`, och den finns inte här (`*.pem` är
ignorerad).

## titta_på_tv

ID: `ebcjojokcokadcanfckdmmakijnibmge`

Klick på ikonen (Göran Persson) eller `Alt+Shift+T` skickar fliken till
`script.apple_tv_spela` i Home Assistant (repo `ahbuk1-homeassistant`,
`packages/apple_tv.yaml`), som gör resten:

- **YouTube** → djuplänk till YouTube-appen på Apple TV:n, med videons
  nuvarande position som `start` (sekunder; under 5 s räknas som början)
- **Sida med en riktig `.mp4`/`.m4v`/`.mov` i `<video>`** → filen strömmas
  med AirPlay
- **Allt annat** → sidans URL som djuplänk
- Högerklick på länk eller video → **Titta på TV**

Lyckat anrop pausar videon i fliken. Ikonens badge: `…` → `OK` / `FEL`
(hovra för HA:s felmeddelande).

**Inställningar** (öppnas automatiskt första gången): HA-adress
(standard `http://10.10.10.200`) och en long-lived token från HA
(Profil → Säkerhet). Token ligger i `chrome.storage.local`, aldrig i sync.

**Behörigheter:** `activeTab` + `scripting` (läsa flikens URL och video vid
klick, inget annars), `storage`, `contextMenus`, host-behörighet för
`http://10.10.10.200/*`. Annan HA-adress begärs vid sparning.
