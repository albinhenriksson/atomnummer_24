// ubm-ikonvakt: hittar sidans ikonfonter åt Stylus-stilen "UbuntuMono NF överallt".
//
// Gör två saker:
//  1. Sätter --ubm-sidans-ikonfonter på :root till de @font-face-familjer som
//     kan ha PUA-glyfer. Då hittar PUA-ikoner rätt font via vanlig fallback,
//     oavsett vad ikonfonten heter.
//  2. Läser sidans CSSOM. Varje regel som sätter en ikonfont DIREKT på ett
//     element (alltså inte på ::before) ger märkning med [data-ubm-ikon] på
//     de element den matchar. Stilen undantar dem, och då fungerar
//     ligaturikoner även bakom Googles obfuskerade klassnamn.
//
// Princip: kasta aldrig fel in i sidan. Allt är inlindat. Hellre missa än krascha.

(() => {
  'use strict';

  const MARK = 'data-ubm-ikon';
  const VAR = '--ubm-sidans-ikonfonter';
  const STYLE_ID = 'ubm-ikonvakt';
  const TOM = '"UBM ingenting"';
  const MAX_FAMILJER = 40;

  const IKONNAMN = /icon|symbol|awesome|glyph|codicon|fontello|icomoon|feather|lucide|tabler|phosphor|dashicons|genericons|octicon|material|iconfont|^fa$|^fa[-\s]/i;
  const PUA = [[0xE000, 0xF8FF], [0xF0000, 0x10FFFF]];

  const ikonFamiljer = new Set();      // gemener
  const fallbackFamiljer = new Map();  // gemener -> originalnamn, ikoner först
  const ikonSelektorer = new Set();
  let kombinerad = '';
  let lästaLängder = new WeakMap();    // CSSStyleSheet -> antal regler vid senaste läsning
  const hämtade = new Map();           // url -> CSSStyleSheet | null | 'pågår'
  let publicerat = '';

  // ---------- små hjälpare ----------

  const avcitera = (s) => {
    s = s.trim();
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      s = s.slice(1, -1).replace(/\\(.)/g, '$1');
    }
    return s.trim();
  };

  const citera = (s) => '"' + s.replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ') + '"';

  // Delar en lista på kommatecken på toppnivå (inte inne i (), [] eller strängar).
  function delaLista(s) {
    const ut = [];
    let djup = 0, citat = '', start = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (citat) {
        if (c === '\\') i++;
        else if (c === citat) citat = '';
      } else if (c === '"' || c === "'") citat = c;
      else if (c === '(' || c === '[') djup++;
      else if (c === ')' || c === ']') djup--;
      else if (c === ',' && djup === 0) { ut.push(s.slice(start, i).trim()); start = i + 1; }
    }
    ut.push(s.slice(start).trim());
    return ut.filter(Boolean);
  }

  function tolkaIntervall(ur) {
    const ut = [];
    for (let del of (ur || 'U+0-10FFFF').split(',')) {
      del = del.trim().replace(/^u\+/i, '');
      if (!del) continue;
      let a, b;
      if (del.includes('?')) { a = del.replace(/\?/g, '0'); b = del.replace(/\?/g, 'F'); }
      else if (del.includes('-')) [a, b] = del.split('-');
      else a = b = del;
      const lo = parseInt(a, 16), hi = parseInt(b, 16);
      if (Number.isFinite(lo) && Number.isFinite(hi)) ut.push([lo, hi]);
    }
    return ut;
  }

  const rörPUA = (ints) => ints.some(([a, b]) => PUA.some(([p, q]) => a <= q && b >= p));
  const baraPUA = (ints) => ints.length > 0 && ints.every(([a, b]) => PUA.some(([p, q]) => a >= p && b <= q));

  function lösVar(värde) {
    if (!värde.includes('var(')) return värde;
    let rot;
    try { rot = getComputedStyle(document.documentElement); } catch { return värde; }
    return värde.replace(/var\(\s*(--[\w-]+)\s*(?:,([^)]*))?\)/g,
      (_, namn, reserv) => rot.getPropertyValue(namn).trim() || (reserv || '').trim());
  }

  const ärIkonFamilj = (namn) => !!namn && (ikonFamiljer.has(namn.toLowerCase()) || IKONNAMN.test(namn));

  function giltigSelektor(sel) {
    try { document.createDocumentFragment().querySelector(sel); return true; } catch { return false; }
  }

  // ---------- 1. fonter ----------

  function läsFonter() {
    let nyIkon = false;
    const perFamilj = new Map();
    try {
      for (const face of document.fonts) {
        const fam = avcitera(face.family || '');
        if (!fam || /^UBM /.test(fam)) continue;
        if (!perFamilj.has(fam)) perFamilj.set(fam, []);
        perFamilj.get(fam).push(tolkaIntervall(face.unicodeRange));
      }
    } catch { return false; }

    for (const [fam, ytor] of perFamilj) {
      const nyckel = fam.toLowerCase();
      const ikon = IKONNAMN.test(fam) || ytor.every(baraPUA);
      if (ikon && !ikonFamiljer.has(nyckel)) { ikonFamiljer.add(nyckel); nyIkon = true; }
      // Ikoner först i fallback-listan. Övriga bara om de kan täcka PUA.
      // Google Fonts-subset (latin, kyrilliska …) åker alltså inte med.
      if (!fallbackFamiljer.has(nyckel) && (ikon || ytor.some(rörPUA))) {
        if (ikon) {
          const resten = [...fallbackFamiljer];
          fallbackFamiljer.clear();
          fallbackFamiljer.set(nyckel, fam);
          for (const [k, v] of resten) fallbackFamiljer.set(k, v);
        } else {
          fallbackFamiljer.set(nyckel, fam);
        }
      }
    }
    publicera();
    return nyIkon;
  }

  function publicera() {
    const rot = document.documentElement;
    if (!rot) return;
    const lista = [...fallbackFamiljer.values()].slice(0, MAX_FAMILJER).map(citera).join(', ') || TOM;
    let el = document.getElementById(STYLE_ID);
    if (lista === publicerat && el?.isConnected) return;
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
    }
    el.textContent = `:root { ${VAR}: ${lista} !important; }`;
    if (!el.isConnected) rot.appendChild(el);
    publicerat = lista;
  }

  // ---------- 2. CSSOM ----------

  function allaStilmallar() {
    const ut = [];
    try { ut.push(...document.styleSheets); } catch {}
    try { ut.push(...document.adoptedStyleSheets); } catch {}
    return ut;
  }

  function regler(sheet) {
    try { return sheet.cssRules; } catch { return null; } // korsdomän → null
  }

  function läsStilmall(sheet, nya) {
    const r = regler(sheet);
    if (r === null) {
      if (sheet.href) hämtaKorsdomän(sheet.href, nya);
      return;
    }
    if (lästaLängder.get(sheet) === r.length) return;
    lästaLängder.set(sheet, r.length);
    gåIgenom(r, nya);
  }

  function gåIgenom(lista, nya) {
    for (const regel of lista) {
      try {
        if (regel instanceof CSSStyleRule) {
          prövaRegel(regel, nya);           // nästlade regler hoppas över med flit
        } else if (regel instanceof CSSImportRule) {
          if (regel.styleSheet) läsStilmall(regel.styleSheet, nya);
        } else if (regel.cssRules) {        // @media, @supports, @layer, @container …
          gåIgenom(regel.cssRules, nya);
        }
      } catch {}
    }
  }

  function prövaRegel(regel, nya) {
    const ff = regel.style.getPropertyValue('font-family');
    if (!ff) return;
    const först = avcitera(delaLista(lösVar(ff))[0] || '');
    if (!ärIkonFamilj(först)) return;
    for (const sel of delaLista(regel.selectorText || '')) {
      // Regler på pseudo-element berörs inte av vår *-regel. Skippa, annars
      // skulle t.ex. .knapp::before { font-family: ikoner } undanta knapptexten.
      if (/::|:(before|after|first-letter|first-line|marker|placeholder|selection|backdrop)\b/i.test(sel)) continue;
      if (sel.includes('&')) continue;
      if (ikonSelektorer.has(sel) || !giltigSelektor(sel)) continue;
      ikonSelektorer.add(sel);
      nya.push(sel);
    }
  }

  function hämtaKorsdomän(href, nya) {
    if (hämtade.has(href)) {
      const s = hämtade.get(href);
      if (s && s !== 'pågår') läsStilmall(s, nya); // redan tolkad
      return;
    }
    hämtade.set(href, 'pågår');
    try {
      chrome.runtime.sendMessage({ typ: 'hämta-css', url: href }, (svar) => {
        void chrome.runtime.lastError; // tysta "receiving end does not exist"
        if (!svar?.ok) { hämtade.set(href, null); return; }
        try {
          const s = new CSSStyleSheet();
          s.replaceSync(svar.text); // @import ignoreras, det är ok
          hämtade.set(href, s);
          const egna = [];
          läsStilmall(s, egna);
          if (egna.length) { bygg(); märk(document.documentElement); }
          läsFonter(); // @font-face i den mallen syns nu i document.fonts
        } catch { hämtade.set(href, null); }
      });
    } catch { hämtade.set(href, null); }
  }

  // ---------- märkning ----------

  function bygg() {
    kombinerad = [...ikonSelektorer].join(', ');
  }

  function märk(rot) {
    if (!kombinerad || !rot || rot.nodeType !== 1) return;
    try {
      if (rot.matches(kombinerad) && !rot.hasAttribute(MARK)) rot.setAttribute(MARK, '');
      for (const el of rot.querySelectorAll(kombinerad)) {
        if (!el.hasAttribute(MARK)) el.setAttribute(MARK, '');
      }
    } catch {
      // En selektor som var giltig i fragment men inte här? Bygg om en och en.
      for (const sel of [...ikonSelektorer]) if (!giltigSelektor(sel)) ikonSelektorer.delete(sel);
      bygg();
    }
  }

  // ---------- orkestrering ----------

  let schemalagd = 0;
  function skanna() {
    schemalagd = 0;
    if (läsFonter()) lästaLängder = new WeakMap(); // ny ikonfamilj → läs om allt
    const nya = [];
    for (const s of allaStilmallar()) läsStilmall(s, nya);
    if (nya.length) { bygg(); märk(document.documentElement); }
    publicera();
  }
  function schemalägg(ms = 60) {
    if (!schemalagd) schemalagd = setTimeout(skanna, ms);
  }

  function start() {
    // DOM-ändringar: märk direkt i observer-callbacken (körs före paint, alltså
    // ingen blink), och skanna stilmallar lite senare.
    new MutationObserver((poster) => {
      let stil = false;
      for (const p of poster) {
        if (p.type === 'attributes') { märk(p.target); continue; }
        for (const n of p.addedNodes) {
          if (n.nodeType !== 1) {
            if (n.parentNode?.nodeName === 'STYLE') stil = true;
            continue;
          }
          märk(n);
          if (n.nodeName === 'STYLE' || n.nodeName === 'LINK' || n.querySelector?.('style, link')) stil = true;
        }
        if (p.target?.nodeName === 'STYLE') stil = true;
      }
      if (stil) schemalägg();
      if (!document.getElementById(STYLE_ID)) publicera();
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

    // <link> laddar asynkront.
    document.addEventListener('load', (e) => { if (e.target?.nodeName === 'LINK') schemalägg(); }, true);

    // Fonter som börjar laddas (även sena @font-face).
    try {
      document.fonts.addEventListener('loading', () => schemalägg());
      document.fonts.addEventListener('loadingdone', () => schemalägg());
    } catch {}

    // CSS-in-JS via insertRule syns inte för MutationObserver. Billig koll
    // på regelantal då och då, bara när fliken syns.
    setInterval(() => { if (document.visibilityState === 'visible') schemalägg(0); }, 2000);

    skanna();
    document.addEventListener('DOMContentLoaded', () => schemalägg(0), { once: true });
    addEventListener('load', () => schemalägg(0), { once: true });
  }

  if (document.documentElement) start();
  else new MutationObserver((_, o) => {
    if (document.documentElement) { o.disconnect(); start(); }
  }).observe(document, { childList: true });
})();
