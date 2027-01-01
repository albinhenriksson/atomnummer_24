# atomnummer_24

Atomic number 24 is chromium. These are my Chromium extensions, loaded unpacked straight from this
repo.

| Extension | Does |
|---|---|
| [`titta_på_tv`](titta_på_tv/) (*watch on TV*) | Sends the video in the current tab to an Apple TV through Home Assistant |
| [`ubuntu_mono_nf_överallt`](ubuntu_mono_nf_överallt/) (*everywhere*) | Shows all text on all websites in Ubuntu Mono without breaking the icons |

The extensions themselves are in Swedish.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the extension's folder.
3. After a `git pull`, press ↻ on the extension.

## titta_på_tv

Click the icon or press `Alt+Shift+T`, and the video goes on where you were, on the big screen. The tab
pauses itself once Home Assistant has accepted the video.

- **YouTube** opens in the YouTube app on the Apple TV, at the same second.
- **A page with a real `.mp4`, `.m4v` or `.mov`** is streamed with AirPlay.
- **Anything else** is sent as a deep link.
- Right-click a link or a video and choose **Titta på TV** to send just that.

The badge on the icon shows `…` and then `OK` or `FEL` (*error*). Hover over it for the message from Home
Assistant.

The extension does one thing: it finds the page's main video and calls `script.apple_tv_spela` in Home
Assistant with a `url` and, if you're more than five seconds in, a `start` in seconds. You write that
script yourself, since it depends on your Apple TV.

**Settings** open by themselves the first time. They take the address of your Home Assistant and a
long-lived token. The token is kept in `chrome.storage.local` and is never synced.

**Permissions:** `activeTab` and `scripting`, to read the tab's address and video when you click and at no
other time. `storage`, `contextMenus`, and access to one local address. If your Home Assistant is somewhere
else, the extension asks for that address when you save.

The `key` in `manifest.json` is public. It pins the extension's ID, so the settings survive even if the
folder moves.

The icon is Göran Persson, prime minister of Sweden from 1996 to 2006.

## ubuntu_mono_nf_överallt

I read best in Ubuntu Mono. Forcing one font on every website is easy, but then every icon
turns into an empty box, because most sites draw their icons with a font too. This is a stylesheet and an
extension that solve that together.

- **The stylesheet** ([`.user.css`](ubuntu_mono_nf_överallt/ubuntu_mono_nf_överallt.user.css), for Stylus)
  replaces the font for everything except Unicode's Private Use Area, which is where icon fonts keep
  their glyphs. Those characters fall through to the site's own font.
- **The extension** finds the fonts that are icon fonts, whatever they're called, and marks the elements
  that use them, so the stylesheet leaves them alone. That also covers icons written as ordinary words,
  which is how Google's Material Symbols work.

It reads the page's style sheets to do that. Sheets from other domains are fetched by the service worker,
which only accepts CSS, sends no cookies, stops at 5 MB and refuses addresses on your local network, so
that a website can't use it to poke at your router.

You need the stylesheet, the extension and the UbuntuMono Nerd Font installed on your computer.
