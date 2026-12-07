(() => {
// Moteur de composition : appareils 3D (portable, iPhone, panneaux), lecture des clips réels image par image,
// curseur et taps rejoués depuis le journal des gestes, textes animés. Déterministe : rendu(t) -> même image.
'use strict';

// ---------------------------------------------------------------- outils
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const k = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, u) => a + (b - a) * u;
const E = {
  lin: (u) => u,
  inOut: (u) => (u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
  out: (u) => 1 - (1 - u) ** 3,
  in: (u) => u * u * u,
  expoOut: (u) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u)),
  expoInOut: (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < .5 ? 2 ** (20 * u - 10) / 2 : (2 - 2 ** (-20 * u + 10)) / 2),
  back: (u) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; },
  sine: (u) => -(Math.cos(Math.PI * u) - 1) / 2,
};
/** Interpolation par clés : [[t, v], ...] avec easing entre clés. */
function cles(t, kf, ease = E.inOut) {
  if (t <= kf[0][0]) return kf[0][1];
  for (let i = 1; i < kf.length; i++) {
    if (t <= kf[i][0]) { const [t0, v0] = kf[i - 1], [t1, v1] = kf[i]; const e = kf[i][2] || ease; return mix(v0, v1, e((t - t0) / (t1 - t0))); }
  }
  return kf.at(-1)[1];
}
/** Remappage temps vidéo -> temps clip, linéaire par morceaux (pas d'easing : la vitesse reste naturelle). */
const remap = (t, kf) => cles(t, kf, E.lin);
const ROLES = {
  client: { nom: 'Client', c: '#F2B233' },
  partenaire: { nom: 'Commerce', c: '#34C17B' },
  coursier: { nom: 'Coursier', c: '#4C9BFF' },
  responsable: { nom: 'Responsable', c: '#9B7BFF' },
};

// ---------------------------------------------------------------- clips
const CLIPS = {};
async function chargerClips(noms) {
  await Promise.all(noms.map(async (n) => { CLIPS[n] = await (await fetch(`../captures/clips/${n}/index.json`)).json(); }));
}
/** Image du clip à l'instant tau (secondes depuis le début de l'enregistrement). */
function image(nom, tau) {
  const c = CLIPS[nom]; const cible = c.debut + tau; const im = c.images;
  let lo = 0, hi = im.length - 1;
  if (cible <= im[0].t) return im[0];
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (im[m].t <= cible) lo = m; else hi = m - 1; }
  return im[lo];
}
/** Temps d'un clip B correspondant au même instant réel qu'un temps du clip A (tournages simultanés). */
const synchro = (a, tauA, b) => tauA + CLIPS[a].debut - CLIPS[b].debut;
const evenements = (nom, t0, t1) => CLIPS[nom].evenements.filter((e) => e.t - CLIPS[nom].debut >= t0 && e.t - CLIPS[nom].debut < t1);

// ---------------------------------------------------------------- rendu image (attente du décodage)
const attentes = [];
function poserImage(img, src) {
  if (img.dataset.src === src) return;
  img.dataset.src = src; img.src = src;
  attentes.push(img.decode().catch(() => {}));
}

// ---------------------------------------------------------------- appareils
const $ = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };

class Appareil {
  constructor(el) { this.el = el; this.visible = false; }
  placer({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
    this.el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s})`;
    this.visible = true; this.el.style.visibility = 'visible';
    this.ry = ry; this.rx = rx;
  }
  cacher() { this.visible = false; this.el.style.visibility = 'hidden'; }
}

class Telephone extends Appareil {
  constructor(parent) {
    super($(`<div class="tel">
      <div class="tel-ombre"></div>
      <div class="tel-pastille"><i></i><span></span></div>
      <div class="tel-cadre">
        <div class="tel-bouton b1"></div><div class="tel-bouton b2"></div><div class="tel-bouton b3"></div><div class="tel-bouton b4"></div>
        <div class="tel-ecran">
          <div class="tel-etat"><b>9:41</b><span class="ic"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2.5" width="3" height="9.5" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5l2.6-3.1a4 4 0 0 0-5.2 0zM2.2 5.2a8.4 8.4 0 0 1 11.6 0l-1.5 1.8a6 6 0 0 0-8.6 0zM0 2.6a11.6 11.6 0 0 1 16 0l-1.4 1.7a9.4 9.4 0 0 0-13.2 0z"/></svg><svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="23" height="11" rx="3.2" fill="none" stroke="currentColor" stroke-opacity=".45"/><rect x="2" y="2" width="18" height="8" rx="2"/><path d="M25 4v4a2 2 0 0 0 0-4z" opacity=".5"/></svg></span></div>
          <div class="tel-ile"></div>
          <div class="tel-contenu"><img class="tel-img"><div class="taps"></div></div>
          <div class="tel-reflet"></div>
          <div class="tel-voile"></div>
        </div>
      </div>
    </div>`));
    parent.appendChild(this.el);
    this.img = this.el.querySelector('.tel-img'); this.etat = this.el.querySelector('.tel-etat');
    this.taps = this.el.querySelector('.taps'); this.voile = this.el.querySelector('.tel-voile');
    this.reflet = this.el.querySelector('.tel-reflet'); this.pastille = this.el.querySelector('.tel-pastille');
    this.cadre = this.el.querySelector('.tel-cadre');
  }
  /** Joue le clip `nom` au temps tau ; dessine les taps récents. */
  clip(nom, tau, { taps = true } = {}) {
    const f = image(nom, tau);
    poserImage(this.img, `../captures/clips/${nom}/${f.f}`);
    const c = f.c || '#ffffff';
    this.etat.style.background = c;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    this.etat.style.color = (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111' : '#fff';
    this.taps.innerHTML = '';
    if (taps) dessinerTaps(this.taps, nom, tau, 1);
    this.nomClip = nom; this.tau = tau;
  }
  role(r, { actif = 1, pastille = 1 } = {}) {
    const R = ROLES[r];
    this.pastille.querySelector('span').textContent = R.nom;
    this.el.style.setProperty('--c', R.c);
    this.el.style.setProperty('--actif', actif);
    this.pastille.style.opacity = pastille;
    this.voile.style.opacity = (1 - actif) * 0.5;
    this.reflet.style.backgroundPosition = `${50 + (this.ry || 0) * 2}% 0`;
  }
}

class Portable extends Appareil {
  constructor(parent) {
    super($(`<div class="pc">
      <div class="pc-ombre"></div>
      <div class="pc-socle"><div class="pc-clavier"></div><div class="pc-pave"></div><div class="pc-levre"></div></div>
      <div class="pc-capot">
        <div class="pc-dos"></div>
        <div class="pc-face">
          <div class="pc-pastille"><i></i><span></span></div>
          <div class="pc-cam"></div>
          <div class="pc-ecran"><div class="pc-contenu"><img class="pc-img"><img class="pc-img2"><div class="taps"></div><div class="curseur"><svg viewBox="0 0 28 28"><path d="M7 3.5v19.2l4.6-4.4 3 6.9 3.4-1.5-3-6.7h6.4z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></div></div><div class="pc-reflet"></div><div class="pc-voile"></div></div>
        </div>
      </div>
    </div>`));
    parent.appendChild(this.el);
    this.capot = this.el.querySelector('.pc-capot'); this.img = this.el.querySelector('.pc-img'); this.img2 = this.el.querySelector('.pc-img2');
    this.taps = this.el.querySelector('.taps'); this.curseur = this.el.querySelector('.curseur');
    this.voile = this.el.querySelector('.pc-voile'); this.reflet = this.el.querySelector('.pc-reflet');
    this.socle = this.el.querySelector('.pc-socle'); this.ombre = this.el.querySelector('.pc-ombre');
    this.contenu = this.el.querySelector('.pc-contenu'); this.pastilleEl = this.el.querySelector('.pc-pastille');
  }
  /** Ouverture du capot : 0 fermé, 1 ouvert. */
  ouverture(u) { this.capot.style.transform = `rotateX(${mix(-88, 8, u)}deg)`; }
  angle(deg) { this.capot.style.transform = `rotateX(${deg}deg)`; }
  socleVisible(o) { this.socle.style.opacity = o; this.ombre.style.opacity = o; }
  clip(nom, tau, { curseur = true, transition = null } = {}) {
    const f = image(nom, tau);
    poserImage(this.img, `../captures/clips/${nom}/${f.f}`);
    this.taps.innerHTML = '';
    dessinerTaps(this.taps, nom, tau, 1, true);
    const pos = curseur && positionCurseur(nom, tau);
    if (pos) { this.curseur.style.display = 'block'; this.curseur.style.transform = `translate(${pos.x}px, ${pos.y}px) scale(${pos.appui ? .86 : 1})`; }
    else this.curseur.style.display = 'none';
    this.img2.style.opacity = 0;
    this.nomClip = nom; this.tau = tau;
  }
  /** Fondu enchaîné vers un second clip (u : 0 -> 1). */
  vers(nom, tau, u, style = 'glisse') {
    if (u <= 0) return;
    const f = image(nom, tau);
    poserImage(this.img2, `../captures/clips/${nom}/${f.f}`);
    const e = E.expoInOut(u);
    if (style === 'glisse') {
      this.img2.style.opacity = 1;
      this.img2.style.transform = `translateX(${(1 - e) * 100}%)`;
      this.img.style.transform = `translateX(${-e * 30}%) scale(${1 - e * .06})`;
      this.img2.style.filter = `blur(${Math.sin(e * Math.PI) * 6}px)`;
      this.img.style.filter = `brightness(${1 - e * .6}) blur(${Math.sin(e * Math.PI) * 6}px)`;
    } else {
      this.img2.style.opacity = e; this.img2.style.transform = ''; this.img2.style.filter = '';
    }
    if (u >= 1) this.curseur.style.display = 'none';
  }
  reinitTransitions() { this.img.style.transform = ''; this.img.style.filter = ''; this.img2.style.transform = ''; this.img2.style.filter = ''; }
  etat({ voile = 0, pastille = 0, role = 'responsable' } = {}) {
    this.voile.style.opacity = voile;
    this.pastilleEl.style.opacity = pastille;
    this.pastilleEl.querySelector('span').textContent = ROLES[role].nom + ' · back-office web';
    this.el.style.setProperty('--c', ROLES[role].c);
    this.reflet.style.backgroundPosition = `${50 + (this.ry || 0) * 2.5}% 0`;
  }
}

/** Panneau flottant (écran web sans portable). */
class Panneau extends Appareil {
  constructor(parent) {
    super($(`<div class="panneau"><img><div class="pan-reflet"></div><div class="pan-titre"></div></div>`));
    parent.appendChild(this.el); this.img = this.el.querySelector('img'); this.titre = this.el.querySelector('.pan-titre');
  }
  clip(nom, tau) { const f = image(nom, tau); poserImage(this.img, `../captures/clips/${nom}/${f.f}`); }
  fixe(src) { poserImage(this.img, src); }
  opacite(o) { this.el.style.opacity = o; }
}

// ---------------------------------------------------------------- taps et curseur
function dessinerTaps(cible, nom, tau, echelle, souris = false) {
  const debut = CLIPS[nom].debut;
  for (const e of CLIPS[nom].evenements) {
    const dt = tau - (e.t - debut);
    if (e.type === 'tap' && dt > -0.28 && dt < 0.65) {
      const approche = dt < 0 ? 1 - (-dt / 0.28) : 1;
      const onde = dt > 0 ? dt / 0.65 : 0;
      const doigt = souris ? '' : `<div class="doigt" style="left:${e.x}px;top:${e.y}px;opacity:${approche * (1 - onde)};transform:translate(-50%,-50%) scale(${dt < 0 ? 1.25 - approche * .25 : 1 - onde * .15})"></div>`;
      const ring = dt > 0 ? `<div class="onde ${souris ? 'souris' : ''}" style="left:${e.x}px;top:${e.y}px;opacity:${(1 - onde) * .9};transform:translate(-50%,-50%) scale(${.4 + E.out(onde) * 1.6})"></div>` : '';
      cible.insertAdjacentHTML('beforeend', doigt + ring);
    }
    if (e.type === 'swipe' && dt > -0.3 && dt < 1.2) {
      const u = clamp(dt / 0.75); const x = e.x + e.d * E.inOut(u);
      cible.insertAdjacentHTML('beforeend', `<div class="doigt" style="left:${x}px;top:${e.y}px;opacity:${dt < 0 ? 1 + dt / .3 : dt > .9 ? 1 - (dt - .9) / .3 : 1};transform:translate(-50%,-50%)"></div>`);
    }
  }
}
function positionCurseur(nom, tau) {
  const c = CLIPS[nom]; const ev = c.evenements.filter((e) => e.type === 'move' || e.type === 'tap');
  if (!ev.length) return null;
  const t = c.debut + tau;
  let i = ev.findIndex((e) => e.t > t);
  const a = i === -1 ? ev.at(-1) : i === 0 ? ev[0] : ev[i - 1];
  const b = i === -1 || i === 0 ? a : ev[i];
  const u = b === a ? 0 : clamp((t - a.t) / (b.t - a.t));
  const derTap = c.evenements.filter((e) => e.type === 'tap' && e.t <= t).at(-1);
  return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), appui: derTap && t - derTap.t < 0.15 };
}

// ---------------------------------------------------------------- textes
const cacheTextes = new Map();
/** Texte animé mot à mot (entrée t0, sortie t1). html : mots séparés par des espaces, <em> pour l'accent ambre. */
function texte(id, html, t, t0, t1, { classe = 'titre', x = 0, y = 0, align = 'left', largeur = 900, retard = 0.055, fond: fondTexte = false } = {}) {
  let el = cacheTextes.get(id);
  if (!el) {
    el = document.createElement('div'); el.className = 'txt ' + classe;
    el.innerHTML = html.split(/(<br>)/).map((p) => p === '<br>' ? '<br>' : p.split(/\s+/).filter(Boolean)
      .map((m) => `<span class="mot"><span>${m}</span></span>`).join(' ')).join('');
    document.getElementById('ui').appendChild(el); cacheTextes.set(id, el);
  }
  const vis = t > t0 - 0.01 && t < t1 + 0.8;
  el.style.display = vis ? 'block' : 'none';
  if (!vis) return;
  if (fondTexte) {
    el.classList.add('avec-fond');
    Object.assign(el.style, { left: (x + largeur / 2) + 'px', top: y + 'px', textAlign: 'center', width: 'auto', transform: 'translateX(-50%)', whiteSpace: 'nowrap' });
    const o = E.out(k(t, t0 - .1, t0 + .35)) * (1 - E.inOut(k(t, t1 + .15, t1 + .6)));
    el.style.setProperty('--o', o);
  } else Object.assign(el.style, { left: x + 'px', top: y + 'px', textAlign: align, width: largeur + 'px' });
  const mots = el.querySelectorAll('.mot > span');
  mots.forEach((m, i) => {
    const u = E.expoOut(k(t, t0 + i * retard, t0 + i * retard + 0.9));
    const s = E.inOut(k(t, t1, t1 + 0.55));
    m.style.transform = `translateY(${(1 - u) * 105 - s * 40}%)`;
    m.style.opacity = u * (1 - s);
    m.style.filter = `blur(${(1 - u) * 10 + s * 8}px)`;
  });
}

// ---------------------------------------------------------------- scène
let MONDE, CAMERA, FOND;
const A = {};
function creerScene() {
  MONDE = document.getElementById('monde'); CAMERA = document.getElementById('camera'); FOND = document.getElementById('fond');
  A.pc = new Portable(CAMERA);
  A.t1 = new Telephone(CAMERA); A.t2 = new Telephone(CAMERA);
  A.panneaux = [0, 1, 2, 3].map(() => new Panneau(CAMERA));
}
function camera({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
  CAMERA.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
}
function toutCacher() {
  A.pc.cacher(); A.t1.cacher(); A.t2.cacher(); A.panneaux.forEach((p) => p.cacher());
  A.pc.reinitTransitions();
  document.querySelectorAll('#ui .txt').forEach((e) => (e.style.display = 'none'));
}
/** Fond : lueurs qui dérivent lentement, grain qui bouge à chaque image. */
function fond(t, { ambre = 1, violet = .6, noir = 0 } = {}) {
  FOND.style.setProperty('--g1x', `${50 + Math.sin(t * .13) * 18}%`);
  FOND.style.setProperty('--g1y', `${40 + Math.cos(t * .11) * 14}%`);
  FOND.style.setProperty('--g2x', `${30 + Math.cos(t * .09) * 22}%`);
  FOND.style.setProperty('--g2y', `${70 + Math.sin(t * .12) * 12}%`);
  FOND.style.setProperty('--ambre', ambre); FOND.style.setProperty('--violet', violet);
  document.getElementById('grain').style.backgroundPosition = `${(Math.floor(t * 60) * 37) % 200}px ${(Math.floor(t * 60) * 71) % 200}px`;
  document.getElementById('noir').style.opacity = noir;
}

// ---------------------------------------------------------------- repères audio (taps, gestes, transitions)
const REPERES = [];
let dernierTau = new Map();
function repererGestes(t, appareil, cle) {
  if (!appareil.visible || !appareil.nomClip) return;
  const avant = dernierTau.get(cle);
  dernierTau.set(cle, { nom: appareil.nomClip, tau: appareil.tau });
  if (!avant || avant.nom !== appareil.nomClip || appareil.tau <= avant.tau || appareil.tau - avant.tau > 1) return;
  for (const e of evenements(appareil.nomClip, avant.tau, appareil.tau)) if (e.type !== 'move') REPERES.push({ t, type: e.type, appareil: cle });
}

window.MOTEUR = { clamp, k, mix, E, cles, remap, image, synchro, texte, camera, fond, toutCacher, creerScene, chargerClips, A, ROLES, CLIPS, REPERES, repererGestes, attentes };

})();
