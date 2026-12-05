// Outils communs aux étapes.
export const CAST = {
  client: 'client0001@demo.fleetpulse.tn',
  partenaire: 'chezamira@partenaire.fleetpulse.tn',
  coursier: 'karim.bouaziz@livreur.fleetpulse.tn',
  responsable: 'admin@fleetpulse.tn',
};
/** Masque le bandeau « Mode démonstration » (présentation uniquement, l'application n'est pas modifiée). */
export async function masquerBandeau(s, acteur) {
  await s.evalDans(acteur, `(() => {
    if (!document.getElementById('demo-video-css')) { const st = document.createElement('style'); st.id = 'demo-video-css';
      st.textContent = '.bandeau-connexion,#error-toast{display:none!important}'; document.head.appendChild(st); }
    // Toasts d'avertissement du mode développement Expo (LogBox) : masqués à l'image, signalés dans le rapport.
    if (!window.__demoLogBox) {
      window.__demoLogBox = new MutationObserver(() => {
        for (const el of document.querySelectorAll('body *')) {
          if (el.children.length === 0 && /^(Unexpected text node|Warning:|Each child in a list)/.test((el.textContent || '').trim())) {
            let b = el; while (b.parentElement && getComputedStyle(b).position !== 'fixed') b = b.parentElement;
            if (b !== document.body) b.style.display = 'none';
          }
        }
      });
      window.__demoLogBox.observe(document.body, { childList: true, subtree: true });
    }
    for (const el of document.querySelectorAll('body *')) {
      const t0 = (el.innerText || '').trim(); if (t0.length < 90 && /^Mode démonstration — codes/.test(t0)) {
        let b = el; while (b.parentElement && b.parentElement.innerText.trim() === el.innerText.trim()) b = b.parentElement;
        b.style.display = 'none';
      }
    }
  })()`);
}
export async function connecter(s, acteur, email, mdp = 'admin12345') {
  const sel = 'css:input:not([type=password])';
  await s.saisir(acteur, sel, email);
  await s.saisir(acteur, 'css:input[type=password]', mdp);
  await s.clic(acteur, 'Se connecter', { dernier: true });
}

export const tenir = (ms) => new Promise((r) => setTimeout(r, ms));
/** Carton d'introduction de l'étape (lignes révélées une à une), puis fondu vers la scène. */
export async function carton(s, c, duree = 2900) {
  await s.eval(`studio.carton(${JSON.stringify({ ...c, pas: 380 })})`);
  await tenir(duree);
  await s.eval('studio.cacherCarton()');
  await tenir(600);
}
/** Prépare le back-office : page chargée, bandeau masqué, barre latérale réduite (plus de place pour le contenu). */
export async function pageResponsable(s, chemin, attendu) {
  await s.charger('responsable', chemin);
  await tenir(2500);
  if ((await s.texte('responsable')).includes('Mot de passe oublié')) {
    await connecter(s, 'responsable', CAST.responsable);
    await tenir(3000); await s.charger('responsable', chemin);
  }
  await s.attendre(async () => (await s.texte('responsable')).includes(attendu), chemin, 30000);
  await tenir(1200);
  await masquerBandeau(s, 'responsable');
  if (await s.position('responsable', 'Réduire en mode icônes', { exact: true })) { await s.clic('responsable', 'Réduire en mode icônes', { exact: true }); await tenir(500); }
}
/** Marque un bouton d'une ligne de tableau pour pouvoir le cliquer. */
export async function marquerBouton(s, acteur, texteLigne, etiquette) {
  return s.evalDans(acteur, `(() => { const tr = [...document.querySelectorAll('tr')].find((t) => t.innerText.includes(${JSON.stringify(texteLigne)}) && t.querySelector('button'));
    if (!tr) return null; tr.querySelector('button').setAttribute('aria-label', ${JSON.stringify(etiquette)}); return tr.innerText; })()`);
}
export const lire = (f) => JSON.parse(f);
/** Navigation interne d'une app Expo (sans recharger l'iframe, donc sans perdre la session). */
export async function naviguer(s, acteur, chemin) {
  await s.evalDans(acteur, `history.pushState({}, '', ${JSON.stringify(chemin)}); dispatchEvent(new PopStateEvent('popstate', { state: {} }));`);
  await tenir(1800);
}

// ------------------------------------------------------------ parcours complet (Yasmine, Sana, Youssef)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const JOURNAL_BACKEND = new URL('../../../.tmp/demo-backend.log', import.meta.url);
const FICHIER_CAST = new URL('../../../.tmp/cast-parcours.json', import.meta.url);
/** Comptes créés à l'écran, conservés entre les étapes (le studio peut être rechargé). */
export const castParcours = () => (existsSync(FICHIER_CAST) ? JSON.parse(readFileSync(FICHIER_CAST, 'utf8')) : {});
export function majCast(maj) { const c = { ...castParcours(), ...maj }; writeFileSync(FICHIER_CAST, JSON.stringify(c, null, 2)); return c; }
/** Dernier code à 6 chiffres envoyé par « SMS » (journal du backend en mode démo) à un numéro donné. */
export function dernierSms(telephone, motif = '') {
  const lignes = readFileSync(JOURNAL_BACKEND, 'latin1').split(/\r?\n/)
    .filter((l) => l.includes('[SMS -> ') && l.replace(/\s/g, '').includes(telephone.replace(/\s/g, '')) && l.includes(motif));
  return lignes.at(-1)?.match(/\b(\d{6})\b/)?.[1] ?? null;
}
export async function attendreSms(telephone, motif = '', delai = 15000) {
  const fin = Date.now() + delai;
  while (Date.now() < fin) { const c = dernierSms(telephone, motif); if (c) return c; await tenir(400); }
  throw new Error('SMS introuvable pour ' + telephone);
}
/** Choisit une option d'un <select> React par son texte (le menu natif n'apparaît pas à l'image). */
export async function choisirOption(s, acteur, cssSelect, texte, rang = 0) {
  const ok = await s.evalDans(acteur, `(() => { const sel = document.querySelectorAll(${JSON.stringify(cssSelect)})[${rang}]; if (!sel) return false;
    const o = [...sel.options].find((x) => x.textContent.includes(${JSON.stringify(texte)})); if (!o) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, o.value);
    sel.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  if (!ok) throw new Error(`option « ${texte} » introuvable (${cssSelect})`);
}
/** Change de scène avec un court fondu (aucune iframe n'est déplacée). */
export const scene = (s, opts) => s.eval(`studio.scene(${JSON.stringify({ fondu: true, ...opts })})`);
/** Répétition : mêmes gestes sans enregistrer (noms de test). */
export function repetition(s, actif) {
  if (!actif) return;
  s.demarrer = async () => {}; s.arreter = async () => ({ repetition: true }); s.suspendre = () => {}; s.reprendre = () => {};
  s.enCoulisse = async (fn) => fn();
}
/** Import d'un fichier image : intercepte le sélecteur de fichiers ouvert par le clic et lui donne le fichier. */
export async function televerser(s, acteur, cible, fichier) {
  await s.cdp('Page.setInterceptFileChooserDialog', { enabled: true });
  let ecoute;
  const ouvert = new Promise((ok) => { ecoute = (m) => { if (m.method === 'Page.fileChooserOpened') ok(m.params); }; s.ecouteurs.push(ecoute); });
  try {
    await s.clic(acteur, cible, { exact: true });
    const p = await Promise.race([ouvert, tenir(8000).then(() => null)]);
    if (!p) throw new Error('sélecteur de fichiers non ouvert');
    await s.cdp('DOM.setFileInputFiles', { files: [fichier], backendNodeId: p.backendNodeId });
  } finally {
    s.ecouteurs.splice(s.ecouteurs.indexOf(ecoute), 1);
    await s.cdp('Page.setInterceptFileChooserDialog', { enabled: false });
  }
}
/** Onglet de la barre du bas d'une app Expo (le texte seul est ambigu : les écrans cachés restent dans le DOM). */
export async function onglet(s, acteur, nom) {
  const ok = await s.evalDans(acteur, `(() => { const t = [...document.querySelectorAll('[role=tab]')].find((x) => x.textContent.trim().endsWith(${JSON.stringify(nom)}));
    if (!t) return false; t.setAttribute('aria-label', 'onglet-' + ${JSON.stringify(nom)}); return true; })()`);
  if (!ok) throw new Error('onglet introuvable : ' + nom);
  await s.clic(acteur, 'onglet-' + nom, { exact: true });
}
/** Donne une étiquette au premier élément VISIBLE correspondant (les écrans d'onglets cachés restent dans le DOM). */
export async function marquerVisible(s, acteur, css, etiquette) {
  const ok = await s.evalDans(acteur, `(() => { const e = [...document.querySelectorAll(${JSON.stringify(css)})].find((x) => { const r = x.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(x).visibility !== 'hidden'; });
    if (!e) return false; e.setAttribute('aria-label', ${JSON.stringify(etiquette)}); return true; })()`);
  if (!ok) throw new Error('élément visible introuvable : ' + css);
}
/** Fait glisser une carte (souris) : dx, dy en pixels CSS, depuis le centre de la zone visée. */
export async function deplacerCarte(s, acteur, css, dx, dy) {
  const r = await s.evalDans(acteur, `(() => { const e = [...document.querySelectorAll(${JSON.stringify(css)})].find((x) => x.getBoundingClientRect().height > 50);
    if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!r) throw new Error('carte introuvable : ' + css);
  const o = await s.origine(acteur);
  const x = o.x + r.x * o.k, y = o.y + r.y * o.k; dx *= o.k; dy *= o.k;
  await s.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await s.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 30; i++) { await s.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + (dx * i) / 30, y: y + (dy * i) / 30, button: 'left', buttons: 1 }); await tenir(30); }
  await s.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + dx, y: y + dy, button: 'left', clickCount: 1 });
}
