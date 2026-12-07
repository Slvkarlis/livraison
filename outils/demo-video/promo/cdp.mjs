// Petit pilote Chrome DevTools (sans dépendance) pour la vidéo promotionnelle.
// Un Chrome headless par rôle (port dédié, profil dédié) : chaque page reste au premier plan,
// donc le screencast produit des images même quand plusieurs rôles jouent en même temps.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ICI = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export const ROLES = {
  web: { port: 9444, url: 'http://localhost:5173', w: 1440, h: 900, dpr: 2, mobile: false },
  client: { port: 9445, url: 'http://localhost:8081', w: 390, h: 844, dpr: 3, mobile: true },
  partenaire: { port: 9446, url: 'http://localhost:8082', w: 390, h: 844, dpr: 3, mobile: true },
  coursier: { port: 9447, url: 'http://localhost:8084', w: 390, h: 844, dpr: 3, mobile: true },
};

async function version(port) {
  try { return await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { return null; }
}

export async function lancer(port, profil) {
  if (await version(port)) return;
  spawn(CHROME, ['--headless=new', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${port}`,
    '--hide-scrollbars', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1920,1080', '--user-data-dir=' + join(ICI, '..', '..', '..', '.tmp', profil), 'about:blank'],
  { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  for (let i = 0; i < 60 && !(await version(port)); i++) await pause(200);
}

/** Page unique du Chrome d'un rôle. */
export async function role(nom) {
  const R = ROLES[nom];
  await lancer(R.port, 'promo-' + nom);
  const cibles = await (await fetch(`http://127.0.0.1:${R.port}/json/list`)).json();
  const t = cibles.find((c) => c.type === 'page');
  const P = await brancher(t);
  P.role = R; P.nom = nom;
  await P.taille(R.w, R.h, R.dpr, R.mobile);
  return P;
}

async function brancher(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let seq = 0; const attente = new Map(); const ecouteurs = new Set(); const erreurs = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { const p = attente.get(m.id); if (!p) return; attente.delete(m.id); m.error ? p.ko(new Error(m.error.message)) : p.ok(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    for (const f of ecouteurs) f(m);
  };
  const cdp = (method, params = {}) => new Promise((ok, ko) => { const id = ++seq; attente.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
  await cdp('Page.enable'); await cdp('Runtime.enable');
  let rec = null; // enregistrement en cours
  const P = {
    cdp, erreurs, ecouteurs,
    async taille(w, h, dpr, mobile = false) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
      await cdp('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
    },
    async aller(url, attente = 2500) { await cdp('Page.navigate', { url }); await pause(attente); },
    async eval(expr) {
      const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    texte() { return P.eval('document.body.innerText'); },
    async attendre(fn, quoi, delai = 20000) {
      const fin = Date.now() + delai;
      while (Date.now() < fin) { try { if (await fn()) return; } catch {} await pause(250); }
      throw new Error('attente dépassée : ' + quoi);
    },
    async attendreTexte(t, delai) { await P.attendre(async () => (await P.texte()).includes(t), t, delai); },
    async attendreVisible(t, o = {}, delai = 20000) { await P.attendre(async () => !!(await P.position(t, o)), t, delai); },
    /** Centre de l'élément visible (réellement au premier plan) dont le texte ou l'aria-label correspond. */
    async position(texte, { exact = false, dernier = false } = {}) {
      return P.eval(`(() => {
        const t = ${JSON.stringify(texte)};
        const m = (s) => { s = (s || '').trim(); return ${exact} ? s === t : s.includes(t); };
        const ok = (el) => m(el.innerText) || m(el.getAttribute('aria-label')) || m(el.placeholder);
        const vis = (el) => { const r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false;
          const x = r.x + r.width / 2, y = r.y + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
          const h = document.elementFromPoint(x, y); return h && (el.contains(h) || h.contains(el)); };
        const css = t.startsWith('css:') ? t.slice(4) : null;
        const els = css ? [...document.querySelectorAll(css)].filter(vis) : [...document.querySelectorAll('body *')].filter((el) => ok(el) && vis(el));
        const feuilles = els.filter((el) => ![...el.children].some((c) => els.includes(c)));
        const el = ${dernier} ? feuilles.at(-1) : feuilles[0]; if (!el) return null;
        const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
      })()`);
    },
    /** Fait défiler pour amener le texte au centre. */
    async voir(texte, lisse = false) {
      const ok = await P.eval(`(() => { const t = ${JSON.stringify(texte)};
        const els = [...document.querySelectorAll('body *')].filter((el) => el.offsetParent !== null && ((el.innerText || '').trim() === t || (el.getAttribute('aria-label') || '').startsWith(t)));
        const el = els[0]; if (!el) return false; el.scrollIntoView({ block: 'center', behavior: ${lisse} ? 'smooth' : 'instant' }); return true; })()`);
      await pause(lisse ? 1400 : 400); return ok;
    },
    /** Défilement à la molette (réel, fluide) au point donné. */
    async molette(x, y, total, pas = 12, delai = 16) {
      for (let i = 0; i < pas; i++) {
        await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: total / pas });
        await pause(delai);
      }
    },
    journal(ev) { if (rec) rec.evenements.push({ t: Date.now() / 1000, ...ev }); },
    async clicXY(x, y) {
      P.journal({ type: 'tap', x, y });
      await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await pause(60);
      await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await pause(70);
      await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async survol(x, y) { P.journal({ type: 'move', x, y }); await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); },
    async clic(texte, o = {}) {
      let p = await P.position(texte, o);
      if (!p && !texte.startsWith('css:') && await P.voir(texte, true)) p = await P.position(texte, o);
      if (!p && o.attendre !== false) { await P.attendreVisible(texte, o, o.delai || 8000); p = await P.position(texte, o); }
      if (!p) throw new Error('introuvable : ' + texte);
      await P.clicXY(p.x, p.y); return p;
    },
    async saisir(css, valeur, { rang = 0, lent = 0 } = {}) {
      await P.eval(`(() => { const el = document.querySelectorAll(${JSON.stringify(css)})[${rang}]; el.focus(); el.select && el.select(); })()`);
      if (!lent) { await cdp('Input.insertText', { text: valeur }); return; }
      for (const c of valeur) { await cdp('Input.insertText', { text: c }); await pause(lent); }
    },
    async glisser(etiquette, distance = 300) {
      await P.eval(`(() => { const el = [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(etiquette)} && e.getBoundingClientRect().height > 0); if (!el) return; const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 110 || r.top < 0) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); })()`);
      await pause(900);
      const r = await P.eval(`(() => { const el = [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(etiquette)} && e.getBoundingClientRect().height > 0);
        if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2, w: r.width }; })()`);
      if (!r) throw new Error('curseur absent : ' + etiquette);
      const d = Math.min(distance, r.w - 40);
      P.journal({ type: 'swipe', x: r.x, y: r.y, d });
      await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
      for (let i = 1; i <= 24; i++) { await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + (d * i) / 24, y: r.y }] }); await pause(25); }
      await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await pause(900);
      const encore = await P.eval(`!![...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(etiquette)} && e.getBoundingClientRect().height > 0)`);
      if (!encore) return;
      // Secours prévu par le composant sur le web : focus + Entrée.
      await P.eval(`(() => { const el = [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(etiquette)} && e.getBoundingClientRect().height > 0); el && el.focus(); })()`);
      await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await pause(900);
    },
    /** Masque le bandeau « Mode démonstration » (présentation seulement, l'application n'est pas modifiée). */
    async sansBandeau() {
      await P.eval(`(() => {
        if (!document.getElementById('promo-css')) { const s = document.createElement('style'); s.id = 'promo-css'; s.textContent = '.bandeau-connexion,#error-toast{display:none!important}'; document.head.appendChild(s); }
        const go = () => { for (const el of document.querySelectorAll('body *')) { const t = (el.innerText || '').trim();
          if (t.length < 90 && /^Mode démonstration — codes/.test(t)) { let b = el; while (b.parentElement && b.parentElement.innerText.trim() === t) b = b.parentElement; b.style.display = 'none'; } } };
        go(); if (!window.__promoObs) { window.__promoObs = new MutationObserver(go); window.__promoObs.observe(document.body, { childList: true, subtree: true }); }
      })()`);
    },
    async capture(fichier) {
      mkdirSync(dirname(fichier), { recursive: true });
      const r = await cdp('Page.captureScreenshot', { format: 'png' });
      writeFileSync(fichier, Buffer.from(r.data, 'base64'));
      return fichier;
    },
    /** Démarre le screencast : images JPEG horodatées dans captures/clips/<nom>/. */
    async enregistrer(nom) {
      const dossier = join(ICI, 'captures', 'clips', nom);
      rmSync(dossier, { recursive: true, force: true }); mkdirSync(dossier, { recursive: true });
      rec = { nom, dossier, images: [], evenements: [], debut: Date.now() / 1000 };
      const R = P.role;
      const ecoute = async (m) => {
        if (m.method !== 'Page.screencastFrame' || !rec) return;
        const { data, metadata, sessionId } = m.params;
        cdp('Page.screencastFrameAck', { sessionId }).catch(() => {});
        const f = `f${String(rec.images.length).padStart(5, '0')}.jpg`;
        writeFileSync(join(dossier, f), Buffer.from(data, 'base64'));
        rec.images.push({ f, t: metadata.timestamp });
      };
      ecouteurs.add(ecoute); rec.ecoute = ecoute;
      await cdp('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: R.w * R.dpr, maxHeight: R.h * R.dpr, everyNthFrame: 1 });
      // Force une première image même si rien ne bouge.
      await P.eval('document.body.style.outline = "0px solid transparent"; void 0');
      await pause(300);
    },
    async arreter() {
      await cdp('Page.stopScreencast');
      await pause(200);
      const r = rec; ecouteurs.delete(r.ecoute); rec = null;
      const R = P.role;
      writeFileSync(join(r.dossier, 'index.json'), JSON.stringify({ nom: r.nom, role: P.nom, w: R.w, h: R.h, dpr: R.dpr,
        debut: r.debut, fin: Date.now() / 1000, images: r.images, evenements: r.evenements }));
      console.log(`clip ${r.nom} : ${r.images.length} images, ${(Date.now() / 1000 - r.debut).toFixed(1)} s`);
      return r;
    },
    detacher() { ws.close(); },
  };
  return P;
}

/** Repère commun : marque un instant dans tous les enregistrements. */
export const maintenant = () => Date.now() / 1000;
