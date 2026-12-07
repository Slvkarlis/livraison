// Pilote Chrome DevTools pour le studio : clics réels dans les iframes (jamais mises à l'échelle),
// saisie, légendes, enregistrement par screencast (images horodatées -> MP4 par ffmpeg).
//
// Chrome reste ouvert entre deux étapes (port 9333) : les sessions des téléphones, gardées en mémoire, survivent.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ICI = fileURLToPath(new URL('.', import.meta.url));
export const VIDEOS = join(ICI, 'videos');
const PORT = 9333;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const LARGEUR = 1280, HAUTEUR = 720, ECHELLE = 1.875; // canevas CSS 1280x720 rendu en 2400x1350 puis 1080p : écrans 1,5x
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export const URLS = { client: 'http://localhost:8081', client2: 'http://localhost:8081', client3: 'http://localhost:8081', partenaire: 'http://localhost:8082', partenaire2: 'http://localhost:8082', partenaire3: 'http://localhost:8082', coursier: 'http://localhost:8084', responsable: 'http://localhost:5173' };

async function versionChrome() {
  try { return await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { return null; }
}

export async function lancerChrome() {
  if (await versionChrome()) return;
  const profil = join(ICI, '..', '..', '.tmp', 'demo-video-chrome');
  spawn(CHROME, ['--headless=new', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${PORT}`,
    '--hide-scrollbars', '--disk-cache-size=50000000', '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process,OriginKeyedProcessesByDefault', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + join(ICI, '..', '..', '.tmp', 'qr-camera.y4m'),
    `--window-size=${LARGEUR},${HAUTEUR}`, '--user-data-dir=' + profil, 'about:blank'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  for (let i = 0; i < 50 && !(await versionChrome()); i++) await pause(200);
}

export async function connecter() {
  await lancerChrome();
  const cibles = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = cibles.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let seq = 0; const attente = new Map(); const ecouteurs = [];
  const journal = { exceptions: [], api: [], console: [] };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { const t = attente.get(m.id); if (!t) return; attente.delete(m.id); m.error ? t.ko(new Error(m.error.message)) : t.ok(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') journal.exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Network.responseReceived' && m.params.response.url.includes(':8083/') && m.params.response.status >= 400)
      journal.api.push(m.params.response.status + ' ' + m.params.response.url);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') journal.console.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
    for (const f of ecouteurs) f(m);
  };
  const cdp = (method, params = {}) => new Promise((ok, ko) => { const id = ++seq; attente.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: LARGEUR, height: HAUTEUR, deviceScaleFactor: ECHELLE, mobile: false });
  return new Studio(cdp, ws, ecouteurs, journal);
}

class Studio {
  constructor(cdp, ws, ecouteurs, journal) { Object.assign(this, { cdp, ws, ecouteurs, journal }); this.enregistrement = null; }

  async eval(expression) {
    const r = await this.cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async ouvrirStudio(page = process.env.STUDIO || 'studio.html') {
    await this.cdp('Page.navigate', { url: 'http://localhost:8095/' + page });
    await this.attendre(() => this.eval('!!window.studio'), 'studio', 15000);
  }
  /** Cherche le cadre (iframe) d'un acteur par son nom. */
  async cadre(acteur) {
    for (let i = 0; i < 40; i++) {
      const { frameTree } = await this.cdp('Page.getFrameTree');
      const f = (frameTree.childFrames || []).find((c) => c.frame.name === acteur);
      if (f) return f.frame.id;
      await pause(250);
    }
    throw new Error('cadre absent : ' + acteur);
  }
  async evalDans(acteur, expression) {
    const frameId = await this.cadre(acteur);
    const { executionContextId } = await this.cdp('Page.createIsolatedWorld', { frameId, worldName: 'pilote' });
    const r = await this.cdp('Runtime.evaluate', { expression, contextId: executionContextId, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async charger(acteur, chemin) {
    const url = URLS[acteur] + chemin;
    await this.eval(`studio.frame(${JSON.stringify(acteur)}).src = ${JSON.stringify(url)}; ${acteur === 'responsable' ? `studio.url(${JSON.stringify(url)})` : ''}`);
  }
  async attendre(fn, quoi, delai = 15000) {
    const fin = Date.now() + delai; let derniere;
    while (Date.now() < fin) { try { if (await fn()) return true; } catch (e) { derniere = e; } await pause(250); }
    throw new Error('Délai dépassé : ' + quoi + (derniere ? ' (' + derniere.message + ')' : ''));
  }
  /** Boutons visibles (aria-label | texte), pour écrire les étapes. */
  boutons(acteur) {
    const f = () => [...document.querySelectorAll('[role=button],button,[role=tab],[role=switch],[role=radio],input,textarea,select,a')]
      .filter((e) => e.getBoundingClientRect().height > 0)
      .map((e) => (e.getAttribute('role') || e.tagName) + ' | ' + (e.getAttribute('aria-label') || '') + ' | ' + (e.innerText || e.placeholder || '').replace(/\s+/g, ' ').slice(0, 50) + ' @' + Math.round(e.getBoundingClientRect().top)).join(String.fromCharCode(10));
    return this.evalDans(acteur, '(' + f.toString() + ')()');
  }
  texte(acteur) { return this.evalDans(acteur, 'document.body.innerText'); }
  async attendreTexte(acteur, t, delai = 15000) {
    await this.attendre(async () => (await this.texte(acteur)).includes(t), `« ${t} » chez ${acteur}`, delai);
  }

  /** Position (dans la page du studio) de l'élément cliquable portant ce texte. */
  async position(acteur, cible, { exact = false, dernier = false, index = 0 } = {}) {
    const r = await this.evalDans(acteur, `(() => {
      const cible = ${JSON.stringify(cible)}, exact = ${exact};
      const norme = (s) => (s || '').replace(/\\s+/g, ' ').trim();
      const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
        return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && r.right > 0 && r.left < innerWidth; };
      let els;
      if (cible.startsWith('css:')) els = [...document.querySelectorAll(cible.slice(4))];
      else {
        els = [...document.querySelectorAll('body *')].filter((el) => {
          const t = norme(el.innerText || el.getAttribute('aria-label') || el.placeholder || '');
          const a = norme(el.getAttribute('aria-label') || '');
          return exact ? (t === cible || a === cible) : (t.includes(cible) || a.includes(cible));
        });
        // le plus petit élément qui contient le texte
        els = els.filter((el) => !els.some((o) => o !== el && el.contains(o)));
      }
      els = els.filter(visible);
      if (!els.length) return null;
      const el = ${dernier} ? els[els.length - 1] : els[Math.min(${index}, els.length - 1)];
      let r = el.getBoundingClientRect();
      const couvert = () => { const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !h || !(el === h || el.contains(h) || h.contains(el)); };
      if (r.top < 0 || r.bottom > innerHeight || couvert()) { el.scrollIntoView({ block: 'center', behavior: 'instant' }); r = el.getBoundingClientRect(); }
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    if (!r) return null;
    const o = await this.origine(acteur);
    return { x: o.x + r.x * o.k, y: o.y + r.y * o.k };
  }
  /** Coin haut-gauche de l'iframe dans le studio et son échelle (le studio « reel » réduit les écrans par transform). */
  origine(acteur) {
    return this.eval(`(() => { const f = studio.frame(${JSON.stringify(acteur)}); const r = f.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / (f.offsetWidth || r.width) }; })()`);
  }
  async clic(acteur, cible, options = {}) {
    let p;
    await this.attendre(async () => (p = await this.position(acteur, cible, options)), `élément « ${cible} » chez ${acteur}`, options.delai ?? 12000);
    await this.cliquerA(p.x, p.y);
    return p;
  }
  async cliquerA(x, y) {
    await this.eval(`studio.clic(${x}, ${y})`);
    await this.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await pause(60);
    await this.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  /** Glisser horizontal (curseurs « glisser pour confirmer ») : départ au bord gauche de l'élément. */
  async glisser(acteur, cible, distance = 300) {
    const r = await this.evalDans(acteur, `(() => { const el = [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(cible)} && e.getBoundingClientRect().height > 0);
      if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2, w: r.width }; })()`);
    if (!r) throw new Error('curseur absent : ' + cible);
    const o = await this.origine(acteur);
    const x0 = o.x + r.x * o.k, y = o.y + r.y * o.k, d = Math.min(distance, r.w - 40) * o.k;
    await this.eval(`studio.clic(${x0}, ${y})`);
    // Geste tactile d'abord (PanResponder de React Native Web), la souris en secours
    await this.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
    for (let i = 1; i <= 24; i++) { await this.cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (d * i) / 24, y }] }); await pause(25); }
    await this.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pause(900);
    const encore = await this.evalDans(acteur, `!![...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(cible)} && e.getBoundingClientRect().height > 0)`);
    if (!encore) return;
    await this.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y });
    await this.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y, button: 'left', clickCount: 1 });
    for (let i = 1; i <= 20; i++) { await this.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (d * i) / 20, y, button: 'left', buttons: 1 }); await pause(30); }
    await this.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0 + d, y, button: 'left', clickCount: 1 });
    await pause(900);
    // Dernier recours : la piste se confirme au clavier sur le web (Entrée), comme le prévoit le composant.
    const focus = await this.evalDans(acteur, `(() => { const el = [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === ${JSON.stringify(cible)} && e.getBoundingClientRect().height > 0);
      if (!el) return false; el.focus(); return document.activeElement === el; })()`);
    if (!focus) return;
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  }
  /** Saisie dans un champ repéré par son placeholder, son aria-label ou un sélecteur css:. */
  async saisir(acteur, champ, valeur, options = {}) {
    const sel = champ.startsWith('css:') ? champ.slice(4) : `input[placeholder*="${champ}"], textarea[placeholder*="${champ}"], input[aria-label*="${champ}"], textarea[aria-label*="${champ}"]`;
    await this.clic(acteur, 'css:' + sel, options);
    await pause(120);
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65 });
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65 });
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    await this.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    if (options.lent) for (const ch of valeur) { await this.cdp('Input.insertText', { text: ch }); await pause(options.lent); }
    else await this.cdp('Input.insertText', { text: valeur });
    await pause(150);
  }
  async defiler(acteur, cible, dy) {
    const p = await this.position(acteur, cible);
    await this.cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p.x, y: p.y, deltaX: 0, deltaY: dy });
  }
  legende(texte, acteur) { return this.eval(`studio.legende(${JSON.stringify(texte)}, ${JSON.stringify(acteur || null)})`); }
  scene(s) { return this.eval(`studio.scene(${JSON.stringify(s)})`); }
  async capture(nom) {
    const { data } = await this.cdp('Page.captureScreenshot', { format: 'png' });
    const f = join(ICI, '..', '..', '.tmp', nom + '.png'); writeFileSync(f, Buffer.from(data, 'base64')); return f;
  }

  // ------------------------------------------------------------ enregistrement
  /**
   * Enregistre en flux : chaque image du screencast est envoyée à ffmpeg (stdin), répétée pour tenir une
   * cadence fixe de 30 i/s selon l'horloge murale. Aucune image intermédiaire sur le disque.
   */
  async demarrer(nom) {
    const sortie = join(VIDEOS, nom + '.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-',
      '-vf', 'scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-r', '30', sortie],
      { stdio: ['pipe', 'ignore', 'inherit'] });
    const fini = new Promise((ok) => ff.on('close', ok));
    const maintenant = () => Date.now() / 1000;
    const e = this.enregistrement = { nom, sortie, ff, fini, enPause: false, decalage: 0, debutPause: 0, t0: maintenant(), emises: 0, derniere: null, recues: 0 };
    e.temps = () => maintenant() - e.decalage - e.t0;
    e.combler = (t) => { if (!e.derniere) return; while (e.emises / 30 < t) { ff.stdin.write(e.derniere); e.emises++; } };
    this._ecoute = (m) => {
      if (m.method !== 'Page.screencastFrame') return;
      const { data, sessionId } = m.params;
      this.cdp('Page.screencastFrameAck', { sessionId }).catch(() => {});
      if (e.enPause) return;
      e.combler(e.temps());
      e.derniere = Buffer.from(data, 'base64'); e.recues++;
      if (e.emises === 0) { ff.stdin.write(e.derniere); e.emises = 1; }
    };
    this.ecouteurs.push(this._ecoute);
    await this.cdp('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 });
    await pause(300);
  }
  /** Coupe l'enregistrement pendant une attente (chargement, réseau) : le temps passé n'apparaît pas dans le film. */
  suspendre() { const e = this.enregistrement; e.enPause = true; e.debutPause = Date.now() / 1000; }
  /** Exécute fn hors film (attente réseau, préparation) puis reprend l'enregistrement. */
  async enCoulisse(fn) { const e = this.enregistrement; if (!e || e.enPause) return fn(); this.suspendre(); try { return await fn(); } finally { await pause(150); this.reprendre(); } }
  reprendre() { const e = this.enregistrement; e.decalage += Date.now() / 1000 - e.debutPause; e.enPause = false; }
  async arreter() {
    const e = this.enregistrement;
    if (e.enPause) this.reprendre();
    e.combler(e.temps());
    await this.cdp('Page.stopScreencast');
    this.ecouteurs.splice(this.ecouteurs.indexOf(this._ecoute), 1);
    e.ff.stdin.end();
    await e.fini;
    this.enregistrement = null;
    return { sortie: e.sortie, duree: +(e.emises / 30).toFixed(1), imagesRecues: e.recues };
  }
  fermer() { this.ws.close(); }
}

// ------------------------------------------------------------ API REST (préparation des données)
export const API = 'http://localhost:8083';
export async function appel(jeton, methode, chemin, corps) {
  const r = await fetch(API + chemin, { method: methode,
    headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: 'Bearer ' + jeton } : {}) },
    body: corps === undefined ? undefined : JSON.stringify(corps) });
  const t = await r.text(); let d; try { d = t ? JSON.parse(t) : null; } catch { d = t; }
  if (!r.ok) throw new Error(`${methode} ${chemin} -> ${r.status} ${t.slice(0, 300)}`);
  return d;
}
export const connexion = async (email, mdp = 'admin12345') => (await appel(null, 'POST', '/api/auth/login', { email, motDePasse: mdp })).token;
export const lireJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
export const existe = existsSync;
