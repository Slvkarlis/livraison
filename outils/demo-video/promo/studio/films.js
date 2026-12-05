(() => {
// Timelines des trois films. Chaque plan lit des clips réels ; les remappages temps vidéo -> temps clip
// accélèrent les attentes mais gardent les gestes (taps, saisies, glissés) à vitesse naturelle.
'use strict';
const { clamp, k, mix, E, cles, remap, synchro, texte, camera, fond, A, ROLES, REPERES, repererGestes } = MOTEUR;
const flash = (o) => { document.getElementById('flash').style.opacity = o; };
const sin = Math.sin;
const pulse = (t, a, b) => Math.sin(Math.PI * k(t, a, b));

// ------------------------------------------------------------------ ouverture et clôture (communs)
function creerIntro(largeur, hauteur) {
  const ui = document.getElementById('ui');
  const cy = hauteur / 2;
  const w = largeur;
  // Tracé de pouls : plat, pic façon logo, plat.
  const m = w / 2;
  const d = `M -20 ${cy} H ${m - 260} l 46 -8 l 34 26 l 70 -170 l 92 300 l 56 -150 l 40 30 l 30 -12 H ${w + 20}`;
  ui.insertAdjacentHTML('beforeend', `
    <svg class="intro" id="ecg" viewBox="0 0 ${w} ${hauteur}" width="${w}" height="${hauteur}" style="position:absolute;left:0;top:0">
      <defs><filter id="lueur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <linearGradient id="gr" x1="0" x2="1"><stop offset="0" stop-color="#F2B233" stop-opacity="0"/><stop offset=".25" stop-color="#F2B233"/><stop offset=".75" stop-color="#F6C35A"/><stop offset="1" stop-color="#F2B233" stop-opacity="0"/></linearGradient></defs>
      <path id="ecg-l" d="${d}" fill="none" stroke="url(#gr)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" filter="url(#lueur)"/>
      <circle id="ecg-p" r="9" fill="#FFF3D6" filter="url(#lueur)"/>
    </svg>
    <div class="intro" id="logo"><div class="logo-f"><svg viewBox="0 0 24 24" fill="none" stroke="#F2B233" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path id="logo-l" d="M4 17l5-10 4 7 3-4 4 7" pathLength="1" stroke-dasharray="1" /></svg></div></div>
    <div class="intro" id="rangs"><div class="role-rang" style="top:${cy + 270}px">${Object.values(ROLES).map((r) => `<div class="p" style="--c:${r.c}"><i></i>${r.nom}</div>`).join('')}</div></div>`);
  const l = document.getElementById('ecg-l'); const L = l.getTotalLength();
  l.style.strokeDasharray = L;
  return { l, L, p: document.getElementById('ecg-p'), logo: document.getElementById('logo'), lf: document.querySelector('#logo .logo-f'), ll: document.getElementById('logo-l'), rangs: document.getElementById('rangs') };
}
function jouerIntro(I, t, { t0 = 0, cy, h }) {
  const u = t - t0;
  const ecg = document.getElementById('ecg');
  const vis = u > -0.1 && u < 6.6;
  ecg.style.display = vis ? 'block' : 'none';
  if (vis) {
    const trace = E.inOut(k(u, 0.3, 2.5));
    I.l.style.strokeDashoffset = I.L * (1 - trace);
    const pt = I.l.getPointAtLength(I.L * trace);
    I.p.setAttribute('cx', pt.x); I.p.setAttribute('cy', pt.y);
    I.p.style.opacity = trace > 0 && trace < 1 ? 1 : 0;
    ecg.style.opacity = 1 - E.inOut(k(u, 2.4, 3.1));
    ecg.style.transform = `scale(${1 + E.in(k(u, 2.4, 3.1)) * 0.25})`;
    ecg.style.transformOrigin = '50% 50%';
  }
  // Logo
  const lo = k(u, 2.55, 3.4), sortie = E.in(k(u, 5.5, 6.4));
  I.logo.style.display = u > 2.5 && u < 6.6 ? 'block' : 'none';
  I.lf.style.transform = `translateY(${-118 - 0}px) scale(${E.back(lo) * (1 + sortie * 1.6)})`;
  I.lf.style.opacity = lo * (1 - sortie);
  I.ll.style.strokeDashoffset = 1 - E.inOut(k(u, 2.8, 3.6));
}

// ------------------------------------------------------------------ outils de plan
const flottement = (t, a = 1) => ({ fy: sin(t * 0.9) * 7 * a, fr: sin(t * 0.5) * 1.6 * a });
/** Téléphone : position + rôle + clip, avec flottement. */
function tel(T, t, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = .84 }, role, actif, nomClip, tau, pastille = 1) {
  const f = flottement(t + x * .01);
  T.placer({ x, y: y + f.fy, z, rx, ry: ry + f.fr, rz, s });
  T.clip(nomClip, tau);
  T.role(role, { actif, pastille });
}
function bascule(t, points) { // actif d'un appareil selon des fenêtres [début, fin]
  let a = 0; for (const [d, f] of points) a = Math.max(a, Math.min(E.inOut(k(t, d - .35, d + .05)), 1 - E.inOut(k(t, f - .05, f + .35)))); return a;
}

// Remappages du parcours (temps vidéo principal -> temps clip). Les gestes gardent leur vitesse réelle.
const RM = {
  commande: [[40, .6], [43.6, 4.2], [44.6, 6.2], [45.4, 8.0], [46.0, 8.9], [46.6, 10.6], [47.3, 11.6], [47.9, 14.2], [48.5, 15.0], [48.9, 16.3], [49.4, 16.9],
    [50.1, 19.5], [50.6, 20.6], [51.5, 22.4], [52.0, 23.9], [52.6, 24.7], [53.1, 26.0], [53.7, 26.8], [55.0, 28.6], [56.2, 31.0]],
  preparation: [[56, .8], [56.9, 1.9], [57.6, 3.5], [58.2, 5.5], [58.8, 8.1], [59.3, 10.0], [59.6, 10.8], [60.1, 12.1], [60.5, 12.8], [61.0, 14.0], [61.4, 14.6], [61.9, 15.4], [62.7, 16.6], [63.0, 17.0]],
  offre: [[65.0, .4], [68.2, 3.6], [69.0, 5.4], [69.6, 8.5]],
  collecte: [[69.6, 4.0], [71.0, 10.0], [71.6, 15.2], [72.4, 18.6], [73.4, 21.4], [74.2, 22.6], [74.6, 24.0]],
  suivi: [[64.5, .5], [74.6, 5], [77.6, 33], [78.4, 35.9], [79.0, 36.6], [80.0, 38.2], [80.6, 40.3], [81.2, 41.2], [82.0, 49.5], [82.9, 51.6], [83.6, 52.6], [84.4, 54.4], [85.4, 56.2]],
};

function telephones(t, L) {
    // ---- 7 · Le téléphone sort de la profondeur (40 – 44)
    if (t >= 39.8 && t < 56.4) {
      const u = E.expoOut(k(t, 39.8, 41.9)), g = E.expoInOut(k(t, 43.8, 45.2));
      const pos = { x: mix(mix(L.x7 + 50, L.x7, u), L.xg, g), y: L.y7 + (L.y - L.y7) * g, z: mix(-2000, 0, u), rx: mix(14, 1, u), ry: mix(mix(-48, -14, u), 6, g), s: mix(L.s7, L.s, g) };
      const tau = remap(t, RM.commande);
      const actif = t < 53.9 ? 1 : 1 - E.inOut(k(t, 53.9, 54.4)) * .9;
      tel(A.t1, t, pos, 'client', actif, 'client-commande', tau, g > 0 ? 1 : E.inOut(k(t, 41, 41.8)));
      repererGestes(t, A.t1, 't1');
    }
    texte('k7', 'Applications mobiles', t, 40.7, 43.6, L.k7);
    texte('t7', 'Et dans la poche<br>de <em>chacun.</em>', t, 40.9, 43.5, L.t7);

    // ---- 8 · Commande + réception (44 – 56)
    if (t >= 44 && t < 56.4) {
      const g = E.expoInOut(k(t, 44.1, 45.4));
      const tauC = remap(t, RM.commande);
      const actif = bascule(t, [[54.0, 60]]) * .9 + .1;
      tel(A.t2, t, { x: mix(L.hors, L.xd, g), y: L.y, z: mix(-300, 0, g), rx: 1, ry: mix(-36, -6, g), s: L.s }, 'partenaire', actif, 'partenaire-reception', synchro('client-commande', tauC, 'partenaire-reception'));
    }
    texte('l8a', 'Hana choisit un commerce <em>de son quartier.</em>', t, 45.2, 49.6, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });
    texte('l8b', 'Livraison privée ou <em>de quartier</em>, espèces à la livraison.', t, 49.9, 53.6, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .035 });
    texte('l8c', 'Chez Amira reçoit la commande <em>en direct.</em>', t, 54.0, 56.0, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });

    // ---- 9 · Préparation (56 – 64.6)
    if (t >= 56.2 && t < 65.6) {
      const tauP = remap(t, RM.preparation);
      const sortie = E.expoInOut(k(t, 64.4, 65.5));
      const clientTau = synchro('partenaire-preparation', Math.min(tauP, 17), 'client-statut') + Math.max(0, t - 63) * 1.0;
      if (t < 64.5) tel(A.t1, t, { x: L.xg, y: L.y, rx: 1, ry: 6, s: L.s }, 'client', bascule(t, [[62.9, 64.5]]) * .9 + .1, 'client-statut', clientTau);
      if (t < 63.05) tel(A.t2, t, { x: L.xd, y: L.y, rx: 1, ry: -6, s: L.s }, 'partenaire', 1 - bascule(t, [[62.9, 64.3]]) * .9, 'partenaire-preparation', tauP);
      else tel(A.t2, t, { x: mix(L.xd, L.hors, sortie), y: L.y, z: -sortie * 300, rx: 1, ry: mix(-6, -36, sortie), s: L.s }, 'partenaire', 1 - bascule(t, [[62.9, 64.3]]) * .9, 'partenaire-etiquette', 1 + (t - 63.05));
      repererGestes(t, A.t2, 't2');
    }
    texte('l9a', 'Accepter, préparer, <em>glisser : c’est prêt.</em>', t, 56.6, 62.6, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });
    texte('l9b', 'Le client suit <em>chaque étape.</em>', t, 63.0, 64.6, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });

    // ---- 10 · Coursier : offre, collecte (64.5 – 74.6)
    if (t >= 64.5 && t < 85.6) {
      const tauS = remap(t, RM.suivi);
      const entre = E.expoInOut(k(t, 64.7, 65.9));
      // client à gauche : suivi
      const actifClient = t < 74.4 ? .1 : bascule(t, [[74.6, 80.2], [83.9, 90]]) * .9 + .1;
      tel(A.t1, t, { x: L.xg, y: L.y, rx: 1, ry: 6, s: L.s }, 'client', actifClient, 'client-suivi', tauS);
      repererGestes(t, A.t1, 't1');
      // coursier à droite
      let nom, tau;
      if (t < 69.6) { nom = 'coursier-offre'; tau = remap(t, RM.offre); }
      else if (t < 74.6) { nom = 'coursier-collecte'; tau = remap(t, RM.collecte); }
      else { nom = 'coursier-trajet'; tau = synchro('client-suivi', tauS, 'coursier-trajet'); }
      const actifC = t < 74.4 ? 1 : bascule(t, [[80.2, 83.9]]) * .9 + .1;
      tel(A.t2, t, { x: mix(L.hors, L.xd, entre), y: L.y, z: (1 - entre) * -300, rx: 1, ry: mix(-36, -6, entre), s: L.s }, 'coursier', actifC, nom, tau);
      repererGestes(t, A.t2, 't2');
      if (t > 69.45 && t < 69.75) flash(pulse(t, 69.45, 69.75) * .35);
    }
    texte('l10a', 'Le bon coursier reçoit <em>l’offre.</em>', t, 65.6, 69.2, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });
    texte('l10b', 'Itinéraire guidé, <em>collecte vérifiée par code.</em>', t, 69.8, 74.2, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });
    texte('l11a', 'Le client suit son coursier <em>en direct.</em>', t, 74.8, 79.6, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });
    texte('l11b', 'Remise sécurisée par <em>code ou QR.</em>', t, 79.9, 83.6, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .04 });
    texte('l11c', 'Livrée. <em>Espèces encaissées.</em>', t, 83.9, 85.4, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .05 });

    // ---- 12 · Écosystème : la même course, back-office + coursier (85.4 – 93.2)
    if (t >= 85.3 && t < 93.6) {
      const u = E.expoOut(k(t, 85.3, 87.2)), sortie = E.expoInOut(k(t, 92.4, 93.4));
      const tauW = 8 + (t - 85.3) * 2.6;
      A.pc.placer({ x: mix(-L.hors * 1.4, L.ecoPc.x, u) - sortie * L.hors * 1.3, y: L.ecoPc.y, z: mix(-600, 0, u), rx: L.ecoPc.rx ?? 9, ry: mix(30, L.ecoPc.ry, u) + sin(t * .4) * 1.5, s: L.ecoPc.s });
      if (L.ecoPc.socle === false) { A.pc.angle(0); A.pc.socleVisible(0); } else { A.pc.ouverture(1); A.pc.socleVisible(1); }
      A.pc.clip('web-suivi', tauW, { curseur: false });
      A.pc.etat({ pastille: E.inOut(k(t, 86.2, 87)) * (1 - sortie), role: 'responsable' });
      const tauC = synchro('web-suivi', tauW, 'coursier-trajet');
      if (t < 93.0) tel(A.t2, t, { x: mix(L.xd, L.ecoX, E.expoInOut(k(t, 85.3, 86.8))), y: mix(L.y, L.ecoY, E.expoInOut(k(t, 85.3, 86.8))), rx: 2, ry: mix(-6, -16, E.inOut(k(t, 85.3, 87))), s: mix(L.s, L.ecoS, E.inOut(k(t, 85.3, 86.8))) }, 'coursier', 1, 'coursier-trajet', tauC);
      // le client quitte la scène
      if (t < 86.4) { const o = E.expoInOut(k(t, 85.3, 86.3)); tel(A.t1, t, { x: mix(L.xg, -L.hors, o), y: L.y, z: -o * 400, rx: 1, ry: mix(6, 30, o), s: L.s }, 'client', 1, 'client-suivi', remap(t, RM.suivi)); }
    }
    texte('t12', L.t12txt || 'Une seule course. <em>Tous les écrans.</em>', t, 86.6, 92.2, L.t12);

    // ---- 13 · Ventes et caisse (93 – 97)
    if (t >= 92.9 && t < 98.4) {
      const u = E.expoOut(k(t, 92.9, 94.3)), fin = E.expoInOut(k(t, 96.8, 98.0));
      const g = E.expoInOut(k(t, 92.9, 94.0));
      tel(A.t1, t, { x: mix(-L.hors, L.xg, u), y: L.y + fin * 900, z: mix(-400, 0, u), rx: 1 + fin * 20, ry: mix(30, 6, u), s: L.s }, 'partenaire', 1, 'partenaire-ventes', 1.2 + (t - 92.9) * 1.6);
      tel(A.t2, t, { x: mix(L.ecoX, L.xd, g), y: mix(L.ecoY, L.y, g) + fin * 900, rx: 1 + fin * 20, ry: mix(-16, -6, g), s: mix(L.ecoS, L.s, g) }, 'coursier', 1, 'coursier-caisse', 4.6 + (t - 92.9) * 1.4);
      if (t < 93.2) flash(pulse(t, 92.85, 93.2) * .3);
    }
    texte('l13', 'Ventes du commerce, caisse du coursier : <em>tout se rapproche.</em>', t, 93.6, 96.8, { classe: L.legClasse || 'legende', x: 0, y: L.legY, align: 'center', largeur: L.W, retard: .035 });

}

function cloture(t, d, W, H) {
  const o = d - 97.4; // décalage par rapport au film principal
  if (t >= d) {
    const lo = k(t, 97.6 + o, 98.4 + o);
    I.logo.style.display = 'block';
    I.lf.style.transform = `translateY(-150px) scale(${E.back(lo)})`; I.lf.style.opacity = lo;
    I.ll.style.strokeDashoffset = 1 - E.inOut(k(t, 97.8 + o, 98.7 + o));
    I.rangs.style.display = 'block';
    I.rangs.querySelectorAll('.p').forEach((p, i) => { const u = E.expoOut(k(t, 99.6 + o + i * .12, 100.6 + o + i * .12)); p.style.opacity = u; p.style.transform = `translateY(${(1 - u) * 30}px)`; });
  } else I.rangs.style.display = 'none';
  texte('motf', 'FleetPulse', t, 98.1 + o, 1e4, { classe: 'geant', x: 0, y: H / 2 - 40, align: 'center', largeur: W, retard: .07 });
  texte('sigf', 'Commandez. Préparez. Livrez. <em>Pilotez.</em>', t, 98.8 + o, 1e4, { classe: 'legende', x: 0, y: H / 2 + 125, align: 'center', largeur: W, retard: .08 });
}

// ================================================================== FILM PRINCIPAL 16:9
const W = 1920, H = 1080;
let I;
const LP = { W, H, xg: -255, xd: 255, y: 30, s: .84, hors: 1000, legY: H - 112, x7: 330, y7: 30, s7: .84,
  k7: { classe: 'kicker', x: 150, y: 375, largeur: 700 }, t7: { classe: 'titre', x: 146, y: 422, largeur: 760 },
  ecoPc: { x: -235, y: 20, s: .6, ry: 13 }, ecoX: 640, ecoY: 40, ecoS: .76, t12: { classe: 'titre', x: 0, y: 58, align: 'center', largeur: W, retard: .05 } };
const principal = {
  w: W, h: H, duree: 104,
  clips: ['web-accueil', 'web-commandes', 'web-suivi', 'web-bi-finance', 'web-previsions', 'web-bi-operations', 'web-zones', 'client-commande', 'partenaire-reception',
    'partenaire-preparation', 'client-statut', 'partenaire-etiquette', 'coursier-offre', 'coursier-collecte', 'client-suivi', 'coursier-trajet', 'partenaire-ventes', 'coursier-caisse'],
  init() { I = creerIntro(W, H); },
  rendu(t) {
    fond(t, { ambre: 1, violet: .7, noir: t < 0.25 ? 1 - t / .25 : E.inOut(k(t, 102.6, 104)) });
    flash(0);
    camera({ ry: sin(t * .21) * .8, rx: sin(t * .17) * .5 });

    // ---- 1 · Ouverture (0 – 6.4)
    jouerIntro(I, t, { t0: 0, cy: H / 2, h: H });
    texte('mot', 'FleetPulse', t, 3.05, 5.5, { classe: 'geant', x: 0, y: H / 2 + 0, align: 'center', largeur: W, retard: .07 });
    texte('sig', 'La livraison de quartier, orchestrée en temps réel.', t, 3.7, 5.55, { classe: 'sous', x: 0, y: H / 2 + 175, align: 'center', largeur: W, retard: .035 });

    // ---- 2 · Le portable se lève (5.8 – 13.6)
    if (t >= 5.8 && t < 21.2) {
      const u = E.expoOut(k(t, 5.8, 8.4));
      const d = E.expoInOut(k(t, 13.4, 15.2)); // plongée
      let x = mix(mix(520, 400, u), 0, d), y = mix(mix(330, 60, u), -2, d), z = mix(mix(-900, 0, u), 0, d);
      let rx = mix(mix(26, 13, u) + sin(t * .4) * 1.2, 0, d), ry = mix(mix(-40, -16, u) + k(t, 8.4, 13.4) * 6, 0, d), s = mix(.56, 1.155, d);
      A.pc.placer({ x, y, z, rx, ry, s });
      A.pc.ouverture(E.inOut(k(t, 6.6, 8.8)));
      if (d > 0) A.pc.angle(mix(8, 0, d));
      A.pc.socleVisible(1 - E.inOut(k(t, 13.6, 14.6)));
      const allume = E.inOut(k(t, 8.3, 9.3));
      if (t < 14.0) A.pc.clip('web-accueil', Math.max(0, t - 8.6));
      if (t >= 13.7 && t < 14.4) A.pc.vers('web-commandes', 2 + (t - 13.8), k(t, 13.7, 14.4), 'fondu');
      if (t >= 14.4) A.pc.clip('web-commandes', 2 + (t - 13.8));
      A.pc.etat({ voile: 1 - allume, pastille: 0 });
    }
    texte('k2', 'Back-office responsable', t, 9.0, 12.9, { classe: 'kicker', x: 130, y: 330, largeur: 700 });
    texte('t2', 'Une tour de contrôle<br>pour <em>toute la ville.</em>', t, 9.2, 12.8, { classe: 'titre', x: 126, y: 378, largeur: 1000 });
    texte('s2', 'Commandes, coursiers, zones et finances<br>sur un seul écran.', t, 9.6, 12.7, { classe: 'sous', x: 130, y: 590, largeur: 760, retard: .03 });

    // ---- 3–5 · Plongée dans l'écran : Commandes → Suivi en direct → BI Finance (13.6 – 33.4)
    if (t >= 21.2 && t < 35.2) {
      // zoom sur la carte pendant le suivi, puis retour
      const zIn = E.inOut(k(t, 21.2, 26.4)), zOut = E.expoInOut(k(t, 26.5, 27.6));
      const z = zIn * (1 - zOut);
      const recul = E.expoInOut(k(t, 33.0, 34.6));
      const s = mix(1.155, 1.5, z) * mix(1, .42, recul);
      A.pc.placer({ x: -(1010 - 720) * (s - 1.155) * 1.1, y: -(560 - 450) * (s - 1.155) * 1.1 + recul * 520, z: -recul * 300, rx: z * 2 + recul * 18, ry: -z * 2 - recul * 8, s });
      A.pc.angle(0); A.pc.socleVisible(0);
      if (t < 21.2 + .6) { A.pc.clip('web-commandes', 2 + (t - 13.8)); A.pc.vers('web-suivi', 4 + (t - 20.5) * 1.8, k(t, 20.6, 21.2)); }
      else if (t < 26.9) A.pc.clip('web-suivi', 4 + (t - 20.5) * 1.8, { curseur: false });
      else if (t < 27.6) { A.pc.clip('web-suivi', 4 + (t - 20.5) * 1.8, { curseur: false }); A.pc.vers('web-bi-finance', 1 + (t - 27.2) * 1.3, k(t, 26.9, 27.6)); }
      else A.pc.clip('web-bi-finance', 1 + (t - 27.2) * 1.3);
      A.pc.etat({ voile: recul * .85 });
    } else if (t >= 20.5 && t < 21.2) {
      A.pc.vers('web-suivi', 4 + (t - 20.5) * 1.8, k(t, 20.6, 21.2));
    }
    texte('l3', 'Chaque commande, suivie <em>de la cuisine à la porte.</em>', t, 15.0, 20.2, { classe: 'legende', x: 0, y: H - 128, align: 'center', largeur: W, retard: .04, fond: true });
    texte('l4', 'Chaque coursier, <em>en direct</em> sur la carte.', t, 21.8, 26.4, { classe: 'legende', x: 0, y: H - 128, align: 'center', largeur: W, retard: .04, fond: true });
    texte('l5', 'Rentabilité, flux et trésorerie, <em>au jour près.</em>', t, 28.0, 32.8, { classe: 'legende', x: 0, y: H - 128, align: 'center', largeur: W, retard: .04, fond: true });

    // ---- 6 · Éventail BI (33.2 – 40.4)
    if (t >= 33.2 && t < 40.6) {
      const P = [
        { clip: 'web-previsions', tau: .5, x: -560, y: -100, z: -120, ry: 24, rx: 4, d: 33.4 },
        { clip: 'web-bi-operations', tau: 9.2, x: 150, y: -165, z: -380, ry: -8, rx: 5, d: 33.65 },
        { clip: 'web-zones', tau: 11.2, x: -180, y: 250, z: 40, ry: 12, rx: 3, d: 33.9 },
        { clip: 'web-bi-finance', tau: 3, x: 575, y: 215, z: -160, ry: -24, rx: 4, d: 34.15 },
      ];
      camera({ ry: mix(-7, 7, E.sine(k(t, 33.2, 40.4))), rx: 3, z: mix(0, 260, E.inOut(k(t, 34, 39.4))) });
      P.forEach((p, i) => {
        const u = E.expoOut(k(t, p.d, p.d + 1.5)), o = E.in(k(t, 39.0 + i * .08, 40.2 + i * .08));
        const pan = A.panneaux[i];
        pan.placer({ x: p.x * (1 + o * 1.4), y: p.y * (1 + o * 1.2) + sin(t * .8 + i) * 8, z: mix(-2600, p.z, u) + o * 2400, rx: p.rx + (1 - u) * 30, ry: p.ry * (1 + (1 - u)), s: .38 });
        pan.clip(p.clip, p.tau + (t - p.d) * 1.0);
        pan.opacite(clamp(u * 1.4) * (1 - k(t, 39.9 + i * .08, 40.3 + i * .08)));
      });
    }
    texte('t6', 'Anticiper la demande, <em>zone par zone.</em>', t, 34.4, 38.9, { classe: 'titre', x: 0, y: 70, align: 'center', largeur: W, retard: .05 });
    texte('s6', 'Prévisions IA, cartes 3D et BI, nourries par les données de la plateforme.', t, 35.0, 38.8, { classe: 'sous', x: 0, y: 170, align: 'center', largeur: W, retard: .025 });

    telephones(t, LP);

    cloture(t, 97.4, W, H);

    // Repères audio des transitions
  },
  transitions: [0.3, 2.6, 5.8, 13.4, 20.6, 26.9, 33.2, 39.0, 39.8, 44.1, 54.0, 63.0, 64.7, 69.5, 74.6, 85.3, 92.4, 92.9, 96.8, 97.6],
  impacts: [3.0, 40.6, 98.2],
};


// ================================================================== VERSION VERTICALE 9:16
const VW = 1080, VH = 1920;
const LV = { W: VW, H: VH, xg: -250, xd: 250, y: 110, s: .98, hors: 900, legY: 250, legClasse: 'legende grande', t12txt: 'Une seule course.<br><em>Tous les écrans.</em>', x7: 0, y7: 230, s7: 1.0,
  k7: { classe: 'kicker', x: 0, y: 200, align: 'center', largeur: VW }, t7: { classe: 'titre', x: 0, y: 245, align: 'center', largeur: VW },
  ecoPc: { x: 0, y: -300, s: .66, ry: 10, rx: 3, socle: false }, ecoX: 210, ecoY: 470, ecoS: .74, t12: { classe: 'titre', x: 0, y: 64, align: 'center', largeur: VW, retard: .05 } };
const vertical = {
  w: VW, h: VH, duree: 84,
  clips: principal.clips,
  init() { I = creerIntro(VW, VH); },
  rendu(t) {
    fond(t, { ambre: 1, violet: .7, noir: t < 0.25 ? 1 - t / .25 : E.inOut(k(t, 82.6, 84)) });
    flash(0);
    camera({ ry: sin(t * .21) * .8, rx: sin(t * .17) * .5 });
    jouerIntro(I, t, { t0: 0 });
    texte('mot', 'FleetPulse', t, 3.05, 5.5, { classe: 'geant', x: 0, y: VH / 2, align: 'center', largeur: VW, retard: .07 });
    texte('sig', 'La livraison de quartier,<br>orchestrée en temps réel.', t, 3.7, 5.55, { classe: 'sous', x: 0, y: VH / 2 + 175, align: 'center', largeur: VW, retard: .035 });

    // Portable : se lève, puis plongée dans la carte du suivi en direct (5.4 – 19.6)
    if (t >= 5.4 && t < 20.6) {
      const u = E.expoOut(k(t, 5.4, 8.0));
      const d = E.expoInOut(k(t, 12.4, 14.4));
      const zoom = E.inOut(k(t, 14.0, 18.8));
      const sortie = E.expoInOut(k(t, 19.0, 20.4));
      const s = mix(.66, 1.18, d) * mix(1, 1.45, zoom) * mix(1, .3, sortie);
      A.pc.placer({ x: mix(0, -(1010 - 720) * s * .9, d), y: mix(mix(500, 220, u), -(560 - 450) * s * .6, d) - sortie * 600, z: mix(-900, 0, u) - sortie * 500,
        rx: mix(mix(28, 14, u) + sin(t * .4), 0, d) + sortie * 30, ry: mix(mix(-30, -8, u), 0, d), s });
      A.pc.ouverture(E.inOut(k(t, 6.2, 8.4)));
      if (d > 0) A.pc.angle(mix(8, 0, d));
      A.pc.socleVisible(1 - E.inOut(k(t, 12.6, 13.4)));
      if (t < 12.7) A.pc.clip('web-accueil', Math.max(0, t - 8.0));
      else if (t < 13.3) { A.pc.clip('web-accueil', t - 8.0); A.pc.vers('web-suivi', 6 + (t - 12.7) * 1.8, k(t, 12.7, 13.3), 'fondu'); }
      else A.pc.clip('web-suivi', 6 + (t - 12.7) * 1.8, { curseur: false });
      A.pc.etat({ voile: 1 - E.inOut(k(t, 7.9, 8.9)) + sortie * .8 });
    }
    texte('k2', 'Back-office responsable', t, 8.6, 12.2, { classe: 'kicker', x: 0, y: 230, align: 'center', largeur: VW });
    texte('t2', 'Une tour de contrôle<br>pour <em>toute la ville.</em>', t, 8.8, 12.1, { classe: 'titre', x: 0, y: 275, align: 'center', largeur: VW });
    texte('l4', 'Chaque coursier,<br><em>en direct</em> sur la carte.', t, 14.4, 18.8, { classe: 'titre', x: 0, y: 1440, align: 'center', largeur: VW, retard: .05 });

    // Éventail BI vertical (19.4 – 25.2)
    if (t >= 19.4 && t < 25.6) {
      const P = [
        { clip: 'web-previsions', tau: .5, x: -60, y: -390, z: -100, ry: 16, d: 19.6 },
        { clip: 'web-bi-operations', tau: 9.2, x: 70, y: 60, z: -250, ry: -14, d: 19.85 },
        { clip: 'web-bi-finance', tau: 3, x: -40, y: 500, z: 0, ry: 12, d: 20.1 },
      ];
      camera({ rx: mix(6, -4, E.sine(k(t, 19.4, 25.4))), z: mix(0, 200, E.inOut(k(t, 20, 25))) });
      P.forEach((p, i) => {
        const u = E.expoOut(k(t, p.d, p.d + 1.5)), o = E.in(k(t, 24.4 + i * .08, 25.5 + i * .08));
        const pan = A.panneaux[i];
        pan.placer({ x: p.x * (1 + o * 3), y: p.y * (1 + o * 1.2) + sin(t * .8 + i) * 8, z: mix(-2600, p.z, u) + o * 2400, rx: 4 + (1 - u) * 30, ry: p.ry * (1 + (1 - u)), s: .6 });
        pan.clip(p.clip, p.tau + (t - p.d));
        pan.opacite(clamp(u * 1.4) * (1 - k(t, 25.2 + i * .08, 25.6 + i * .08)));
      });
    }
    texte('t6', 'Anticiper la demande,<br><em>zone par zone.</em>', t, 20.4, 24.4, { classe: 'titre', x: 0, y: 120, align: 'center', largeur: VW, retard: .05 });

    // Téléphones : mêmes plans que le film principal, recomposés (temps principal = t + 15)
    const tm = t + 15;
    if (tm < 92.6) telephones(tm, LV);
    if (t > 77.0 && t < 77.8) flash(pulse(t, 77.0, 77.8) * .5);
    cloture(t, 77.4, VW, VH);
  },
  transitions: [0.3, 2.6, 5.4, 12.4, 19.2, 24.4, 24.8, 29.1, 39.0, 48.0, 49.7, 54.5, 59.6, 70.3, 77.2],
  impacts: [3.0, 25.6, 78.2],
};

// ================================================================== TEASER 16:9 (~25 s)
/** Morceaux du parcours mobile : [début teaser, fin teaser, temps principal au début]. */
const MORCEAUX = [[11.2, 14.4, 46.6], [14.4, 16.6, 52.6], [16.6, 19.0, 82.2], [19.0, 21.4, 87.2]];
const teaser = {
  w: W, h: H, duree: 25.5,
  clips: principal.clips,
  init() { I = creerIntro(W, H); },
  rendu(t) {
    fond(t, { ambre: 1, violet: .7, noir: t < 0.2 ? 1 - t / .2 : E.inOut(k(t, 24.4, 25.5)) });
    flash(0);
    camera({ ry: sin(t * .21) * .8 });
    const ti = t * 1.45; // ouverture accélérée
    jouerIntro(I, ti, { t0: 0 });
    texte('mot', 'FleetPulse', t, 3.05 / 1.45, 5.5 / 1.45, { classe: 'geant', x: 0, y: H / 2, align: 'center', largeur: W, retard: .05 });
    texte('sig', 'La livraison de quartier, orchestrée en temps réel.', t, 3.6 / 1.45, 5.5 / 1.45, { classe: 'sous', x: 0, y: H / 2 + 175, align: 'center', largeur: W, retard: .025 });

    if (t >= 3.6 && t < 8.6) {
      const u = E.expoOut(k(t, 3.6, 5.2)), zoom = E.inOut(k(t, 5.2, 8.2)), sortie = E.expoInOut(k(t, 7.9, 8.6));
      const s = mix(.7, 1.155, u) * mix(1, 1.4, zoom) * mix(1, .4, sortie);
      A.pc.placer({ x: -(1010 - 720) * (s - 1.155 * mix(1, .4, sortie)) * 1.1, y: mix(300, 0, u) - (560 - 450) * Math.max(0, s - 1.155) + sortie * 500, z: mix(-1200, 0, u) - sortie * 400, rx: mix(24, 0, u) + sortie * 20, ry: mix(-30, 0, u), s });
      A.pc.angle(mix(30, 0, u)); A.pc.socleVisible(1 - u);
      A.pc.clip('web-suivi', 8 + (t - 3.6) * 2.2, { curseur: false });
      A.pc.etat({ voile: 1 - E.inOut(k(t, 3.8, 4.6)) + sortie * .8 });
    }
    texte('l4', 'Chaque coursier, <em>en direct</em> sur la carte.', t, 5.3, 7.8, { classe: 'legende', x: 0, y: H - 128, align: 'center', largeur: W, retard: .035, fond: true });

    if (t >= 8.2 && t < 11.6) {
      const P = [
        { clip: 'web-previsions', tau: .5, x: -560, y: -100, z: -120, ry: 24, d: 8.3 },
        { clip: 'web-bi-operations', tau: 9.2, x: 150, y: -165, z: -380, ry: -8, d: 8.45 },
        { clip: 'web-zones', tau: 11.2, x: -180, y: 250, z: 40, ry: 12, d: 8.6 },
        { clip: 'web-bi-finance', tau: 3, x: 575, y: 215, z: -160, ry: -24, d: 8.75 },
      ];
      camera({ ry: mix(-7, 7, E.sine(k(t, 8.2, 11.6))), rx: 3, z: mix(0, 260, E.inOut(k(t, 8.4, 11.2))) });
      P.forEach((p, i) => {
        const u = E.expoOut(k(t, p.d, p.d + 1.2)), o = E.in(k(t, 10.6 + i * .06, 11.5 + i * .06));
        const pan = A.panneaux[i];
        pan.placer({ x: p.x * (1 + o * 1.4), y: p.y * (1 + o * 1.2), z: mix(-2600, p.z, u) + o * 2400, rx: 4 + (1 - u) * 30, ry: p.ry * (1 + (1 - u)), s: .38 });
        pan.clip(p.clip, p.tau + (t - p.d));
        pan.opacite(clamp(u * 1.4));
      });
    }
    texte('t6', 'Anticiper la demande, <em>zone par zone.</em>', t, 8.7, 10.8, { classe: 'titre', x: 0, y: 70, align: 'center', largeur: W, retard: .04 });

    for (const [d, f, m] of MORCEAUX) if (t >= d && t < f) telephones(m + (t - d), LP);
    for (const [d] of MORCEAUX) if (Math.abs(t - d) < .22) flash(pulse(t, d - .22, d + .22) * .45);
    cloture(t, 21.0, W, H);
  },
  transitions: [0.2, 1.8, 3.6, 7.9, 8.2, 10.6, 11.2, 14.4, 16.6, 19.0, 21.0],
  impacts: [2.1, 11.2, 21.6],
};

window.FILMS = { principal, vertical, teaser };

})();
