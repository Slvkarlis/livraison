/*
 * Graphiques de la page BI Finance (maquette v2 validée). SVG dessiné à la main, sans bibliothèque :
 * onglets de métriques + grand graphique annoté (pluie, jours fériés), constats, petits multiples par zone
 * (survol synchronisé), cascade des flux, carte de chaleur jour × heure, commerces, cash et écarts de caisse.
 *
 * Le composant React (pages/BiFinance.tsx) fournit le squelette HTML (attributs data-fp et data-graphe) et appelle
 * monterGraphesFinance ; la fonction rendue nettoie ses écouteurs et l'infobulle au démontage.
 */

export type JourFinance = {
  date: string; gmv: number; revenus: number; commission: number; marge: number; frais: number; remuneration: number;
  livrees: number; creees: number; refusees: number; heures: number[];
  zones: Record<string, number>; partenaires: Record<string, number>;
};
export type EvenementFinance = { date: string; type: 'ferie' | 'pluie'; libelle: string; mm: number | null };
export type GraphesFinance = {
  fin: string; periode: number; jours: JourFinance[]; evenements: EvenementFinance[];
  zones: { id: number; nom: string }[];
  partenaires: { id: number; nom: string; categorie: string; zone: string }[];
  coursiers: { nom: string; cash: number; heures: number }[];
  seuilCash: number;
  ecarts: { semaine: string; lundi: string; manque: number; surplus: number; depots: number; avecEcart: number }[];
};

// ------------------------------------------------------------------ jetons (palette validée)
const C = {
  serie1: '#3D6FD1', precedent: '#BEC1C6', encre: '#15171A', deduction: '#C9CBD0',
  resultat: '#1F6F43', accent: '#F2B233', danger: '#C8312B', neutre: '#B4B7BD',
};
const RAMPE = ['#EEF4FD', '#CFE0F8', '#9DC8F7', '#6AABF1', '#3D6FD1', '#1F5BB8', '#0F4A96'];

// ------------------------------------------------------------------ formats français (espace insécable classique : la police n'a pas U+202F)
const nf = (o: Intl.NumberFormatOptions) => { const f = new Intl.NumberFormat('fr-FR', o); return (v: number) => f.format(v).replace(/ /g, ' '); };
const f0 = nf({ maximumFractionDigits: 0 }), f1 = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f2 = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }), f3 = nf({ minimumFractionDigits: 3, maximumFractionDigits: 3 });
const dt = (v: number) => `${f0(v)} DT`, dt2 = (v: number) => `${f2(v)} DT`, dt3 = (v: number) => `${f3(v)} DT`;
const compact = (v: number) => (Math.abs(v) >= 1000 ? `${f1(v / 1000).replace(',0', '')} k` : f0(v));
const JOURS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const d8 = (s: string) => new Date(`${s}T12:00:00`);
const ddmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const ddmmyyyy = (d: Date) => `${ddmm(d)}/${d.getFullYear()}`;
const jourCourt = (d: Date) => `${JOURS[d.getDay()]} ${ddmm(d)}`;

// ------------------------------------------------------------------ SVG
const NS = 'http://www.w3.org/2000/svg';
type Attrs = Record<string, string | number>;
function el<K extends keyof SVGElementTagNameMap>(nom: K, a: Attrs, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, nom);
  for (const k in a) e.setAttribute(k, String(a[k]));
  if (parent) parent.appendChild(e);
  return e;
}
function texte(p: Element, x: number, y: number, t: string, a?: Attrs) { const e = el('text', { x, y, ...(a ?? {}) }, p); e.textContent = t; return e; }
function html<K extends keyof HTMLElementTagNameMap>(nom: K, classe?: string, contenu?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(nom);
  if (classe) e.className = classe;
  if (contenu != null) e.textContent = contenu;
  return e;
}
function graduations(max: number, n: number) {
  if (max <= 0) return [0, 1];
  const brut = max / n, p = Math.pow(10, Math.floor(Math.log10(brut))), f = brut / p;
  const pas = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p, t: number[] = [];
  for (let v = 0; v <= max + pas * 1e-3; v += pas) t.push(+v.toFixed(6));
  if (t[t.length - 1] < max) t.push(t[t.length - 1] + pas);
  return t;
}
function colonne(x: number, y: number, w: number, h: number, haut: boolean) {
  const r = Math.min(4, w / 2, Math.abs(h)); if (h <= 0) return '';
  return haut ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
    : `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
}
function barreH(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h / 2, w); if (w <= 0) return '';
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}
/** Courbe monotone : jamais de dépassement entre deux points (pas de faux pic). */
function lisse(pts: number[][]) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('');
  const n = pts.length, dx: number[] = [], m: number[] = [], t: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

type LigneBulle = { nom: string; valeur: string; couleur?: string; rond?: boolean };
type ItemLegende = { nom: string; couleur?: string; ligne?: boolean; evt?: string };
type Metrique = {
  lib: string; total: (js: JourFinance[]) => number; fmt: (v: number) => string; fmtAxe: (v: number) => string; mieux: 1 | -1;
};
type Point = { jours: JourFinance[]; date: string; label: string; cle?: string };
type Variation = { x: number; sens: 'bon' | 'mauvais'; texte: string };

const somme = (js: JourFinance[], k: 'gmv' | 'revenus' | 'commission' | 'frais' | 'remuneration' | 'livrees' | 'creees' | 'refusees') =>
  js.reduce((a, j) => a + j[k], 0);

const METRIQUES: Record<string, Metrique> = {
  gmv: { lib: 'Volume d’affaires', total: js => somme(js, 'gmv'), fmt: dt, fmtAxe: compact, mieux: 1 },
  revenus: { lib: 'Revenus FleetPulse', total: js => somme(js, 'revenus'), fmt: dt, fmtAxe: compact, mieux: 1 },
  livrees: { lib: 'Commandes livrées', total: js => somme(js, 'livrees'), fmt: v => f0(v), fmtAxe: v => f0(v), mieux: 1 },
  panier: { lib: 'Panier moyen', total: js => somme(js, 'gmv') / Math.max(1, somme(js, 'livrees')), fmt: dt2, fmtAxe: v => f0(v), mieux: 1 },
  refus: { lib: 'Taux de refus', total: js => (100 * somme(js, 'refusees')) / Math.max(1, somme(js, 'creees')),
    fmt: v => `${f1(v)} %`, fmtAxe: v => `${f0(v)} %`, mieux: -1 },
};
function variation(v: number, p: number | null | undefined, mieux: number): Variation | null {
  if (!p) return null;
  const x = ((v - p) / Math.abs(p)) * 100;
  return { x, sens: x * mieux >= 0 ? 'bon' : 'mauvais', texte: `${x >= 0 ? '▲' : '▼'} ${f1(Math.abs(x))} %` };
}
function points(js: JourFinance[], granularite: string): Point[] {
  if (granularite === 'jour') return js.map(j => ({ jours: [j], date: j.date, label: jourCourt(d8(j.date)) }));
  const sem: Point[] = [];   // blocs complets de 7 jours, le dernier finissant au dernier jour de la période
  for (let fin = js.length; fin - 7 >= 0; fin -= 7) {
    const jours = js.slice(fin - 7, fin);
    sem.unshift({ cle: jours[6].date, jours, date: jours[0].date, label: `7 jours au ${ddmm(d8(jours[6].date))}` });
  }
  return sem;
}
const anc = (h: number) => (h >= 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${h} h`);

/** Monte les graphiques dans racine. Renvoie la fonction de nettoyage (écouteurs, infobulle). */
export function monterGraphesFinance(racine: HTMLElement, FP: GraphesFinance): () => void {
  const $ = (cle: string) => racine.querySelector<HTMLElement>(`[data-fp="${cle}"]`)!;
  const nettoyages: (() => void)[] = [];
  const ecouter = (cible: EventTarget, type: string, f: EventListener) => { cible.addEventListener(type, f); nettoyages.push(() => cible.removeEventListener(type, f)); };
  let animer = true;
  const tracer = (chemin: SVGPathElement) => { if (!animer) return; chemin.style.setProperty('--longueur', String(chemin.getTotalLength())); chemin.classList.add('fp-trace'); };

  // ---------------------------------------------------------------- infobulle (une seule, hors du flux)
  const bulle = html('div', 'bg-infobulle'); bulle.setAttribute('role', 'tooltip'); bulle.hidden = true; document.body.appendChild(bulle);
  nettoyages.push(() => bulle.remove());
  function montrer(evt: PointerEvent, titre: string, lignes: LigneBulle[], pied?: string | (string | null)[]) {
    bulle.replaceChildren(html('div', 'titre', titre));
    for (const l of lignes) {
      const d = html('div', 'ligne'), k = html('span', 'cle');
      k.style.background = l.couleur || 'transparent';
      if (l.rond) Object.assign(k.style, { height: '8px', width: '8px', borderRadius: '50%' });
      d.append(k, html('span', 'nom', l.nom), html('span', 'valeur', l.valeur)); bulle.appendChild(d);
    }
    for (const p of ([] as (string | null)[]).concat(pied ?? [])) if (p) bulle.appendChild(html('div', 'pied', p));
    bulle.hidden = false;
    const bw = bulle.offsetWidth, bh = bulle.offsetHeight;
    let x = evt.clientX + 16, y = evt.clientY - bh - 12;
    if (x + bw > innerWidth - 8) x = evt.clientX - bw - 16;
    if (y < 8) y = evt.clientY + 16;
    bulle.style.left = `${x}px`; bulle.style.top = `${y}px`;
  }
  const cacher = () => { bulle.hidden = true; };
  function legende(zone: HTMLElement, items: ItemLegende[]) {
    zone.replaceChildren();
    for (const it of items) {
      const s = html('span'), i = html('i');
      if (it.evt) { s.className = 'fp-legende-evt'; i.className = it.evt; }
      else { i.style.background = it.couleur ?? ''; if (it.ligne) i.className = 'ligne'; }
      s.append(i, document.createTextNode(it.nom)); zone.appendChild(s);
    }
  }
  function survolMarque(g: Element, grp: Element, afficher: (ev: PointerEvent) => void) {
    grp.addEventListener('pointermove', ev => { g.classList.add('bg-survol'); grp.classList.add('actif'); afficher(ev as PointerEvent); });
    grp.addEventListener('pointerleave', () => { g.classList.remove('bg-survol'); grp.classList.remove('actif'); cacher(); });
  }

  // ---------------------------------------------------------------- état et période
  const etat = { jours: Math.min(56, Math.floor(FP.jours.length / 2)), metrique: 'gmv', granularite: 'jour', tableaux: {} as Record<string, boolean>, tousCommerces: false };
  const evts: Record<string, EvenementFinance[]> = {};
  FP.evenements.forEach(e => { (evts[e.date] = evts[e.date] || []).push(e); });
  const fenetre = () => {
    const n = etat.jours, tout = FP.jours;
    return { cour: tout.slice(tout.length - n), prec: tout.slice(Math.max(0, tout.length - 2 * n), tout.length - n) };
  };

  // bus de survol : graphiques temporels synchronisés
  const abonnes: ((date: string | null) => void)[] = [];
  const survol = (date: string | null) => abonnes.forEach(f => f(date));
  let heroSurvol: ((date: string | null) => void) | null = null;

  // ---------------------------------------------------------------- filtres
  function filtres() {
    const zone = $('periodes'); zone.replaceChildren();
    ([[7, '7 jours'], [28, '4 semaines'], [56, '8 semaines']] as const).forEach(([n, l]) => {
      if (2 * n > FP.jours.length) return;
      const b = html('button', `bi-raccourci ${etat.jours === n ? 'bg-actif' : ''}`, l); b.type = 'button';
      b.setAttribute('aria-pressed', String(etat.jours === n));
      b.addEventListener('click', () => { etat.jours = n; rendre(); }); zone.appendChild(b);
    });
    const { cour, prec } = fenetre();
    $('plage').textContent = `${ddmmyyyy(d8(cour[0].date))} → ${ddmmyyyy(d8(cour[cour.length - 1].date))}`;
    $('plage-prec').textContent = prec.length ? `${ddmm(d8(prec[0].date))} → ${ddmm(d8(prec[prec.length - 1].date))}` : '';
  }

  // ---------------------------------------------------------------- 1. onglets de métriques
  function metriques() {
    const zone = $('metriques'); zone.replaceChildren();
    const { cour, prec } = fenetre();
    for (const [cle, m] of Object.entries(METRIQUES)) {
      const v = m.total(cour), p = m.total(prec), dv = variation(v, p, m.mieux);
      const b = html('button', 'fp-metrique'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(etat.metrique === cle));
      const bas = html('span', 'bas');
      if (dv) { const d = html('span', 'bg-delta', dv.texte); d.dataset.sens = dv.sens; bas.appendChild(d); }
      bas.appendChild(html('span', 'prec', `vs ${m.fmt(p)}`));
      b.append(html('span', 'lib', m.lib), html('span', 'fp-valeur', m.fmt(v)), bas);
      b.addEventListener('click', () => { etat.metrique = cle; metriques(); hero(); });
      zone.appendChild(b);
    }
  }

  // ---------------------------------------------------------------- 1. grand graphique
  function hero() {
    const zone = $('hero'), m = METRIQUES[etat.metrique];
    const { cour, prec } = fenetre();
    const pc = points(cour, etat.granularite), pp = points(prec, etat.granularite);
    if (etat.tableaux.hero) {
      zone.replaceChildren(tableau(['Période', m.lib, 'Période précédente', 'Écart'], pc.map((p, i) => {
        const v = m.total(p.jours), w = pp[i] ? m.total(pp[i].jours) : null, dv = variation(v, w, m.mieux);
        return [p.label, m.fmt(v), w == null ? '—' : m.fmt(w), dv ? dv.texte : '—'];
      })));
      legende($('legende-hero'), []);
      heroSurvol = null;
      return;
    }
    const W = Math.max(320, zone.clientWidth), H = 300, mg = { h: 30, d: 84, b: 30, g: 52 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${m.lib} par ${etat.granularite}` });
    zone.replaceChildren(svg);
    const vc = pc.map(p => m.total(p.jours)), vp = pp.map(p => m.total(p.jours));
    const ticks = graduations(Math.max(...vc, ...vp, 0) * 1.04, 4), ymax = ticks[ticks.length - 1];
    const n = pc.length, larg = W - mg.g - mg.d;
    const x = (i: number) => mg.g + (n === 1 ? larg / 2 : (i * larg) / (n - 1));
    const y = (v: number) => H - mg.b - (v / ymax) * (H - mg.h - mg.b);
    const pas = n > 1 ? larg / (n - 1) : larg;
    const pluieDu = (date: string) => (evts[date] || []).find(v => v.type === 'pluie');
    const ferieDu = (date: string) => (evts[date] || []).some(v => v.type === 'ferie');
    // annotations : bandes de pluie, jours fériés
    const ann = el('g', {}, svg);
    if (etat.granularite === 'jour') {
      let i = 0;
      while (i < n) {
        if (!pluieDu(pc[i].date)) { i++; continue; }
        let j = i;
        while (j + 1 < n && pluieDu(pc[j + 1].date)) j++;
        el('rect', { class: 'fp-bande-pluie', x: x(i) - pas / 2, y: mg.h, width: (j - i + 1) * pas, height: H - mg.h - mg.b }, ann);
        if ((j - i + 1) * pas > 34) texte(ann, x(i) - pas / 2 + 4, mg.h + 12, 'Pluie', { class: 'fp-evt-texte' });
        i = j + 1;
      }
      pc.forEach((p, i) => {
        if (!ferieDu(p.date)) return;
        el('line', { class: 'fp-ferie-ligne', x1: x(i), x2: x(i), y1: mg.h - 4, y2: H - mg.b }, ann);
        const g = el('g', { class: 'fp-ferie-pastille' }, ann);
        el('rect', { x: x(i) - 20, y: mg.h - 22, width: 40, height: 17, rx: 8.5 }, g);
        texte(g, x(i), mg.h - 10, 'Férié', { 'text-anchor': 'middle' });
      });
    } else {
      pc.forEach((p, i) => {
        const pl = p.jours.filter(j => pluieDu(j.date)).length;
        if (pl) el('rect', { class: 'fp-bande-pluie', x: x(i) - pas * 0.4, y: mg.h, width: pas * 0.8, height: H - mg.h - mg.b, opacity: Math.min(1, 0.35 + pl * 0.22) }, ann);
        if (p.jours.some(j => ferieDu(j.date))) {
          const g = el('g', { class: 'fp-ferie-pastille' }, ann);
          el('rect', { x: x(i) - 20, y: mg.h - 22, width: 40, height: 17, rx: 8.5 }, g);
          texte(g, x(i), mg.h - 10, 'Férié', { 'text-anchor': 'middle' });
        }
      });
    }
    // grille et axes
    const grille = el('g', { class: 'bg-grille' }, svg), axe = el('g', { class: 'bg-axe' }, svg);
    ticks.forEach(t => { if (t > 0) el('line', { x1: mg.g, x2: W - mg.d, y1: y(t), y2: y(t) }, grille); texte(axe, mg.g - 10, y(t) + 4, m.fmtAxe(t), { 'text-anchor': 'end' }); });
    el('line', { class: 'bg-base', x1: mg.g, x2: W - mg.d, y1: y(0), y2: y(0) }, svg);
    const tousLes = Math.max(1, Math.ceil(n / (W < 700 ? 5 : 9)));
    pc.forEach((p, i) => {
      const d = d8(p.date);
      const ok = etat.granularite === 'jour' ? (n <= 10 || (d.getDay() === 1 && (n <= 31 || Math.round(i / 7) % 2 === 0))) : i % tousLes === 0;
      if (ok) texte(axe, x(i), H - 9, etat.granularite === 'jour' ? (n <= 10 ? jourCourt(d) : ddmm(d)) : `au ${ddmm(d8(p.cle ?? p.date))}`, { 'text-anchor': 'middle' });
    });
    // séries
    const ptsC = vc.map((v, i) => [x(i), y(v)]), ptsP = vp.slice(0, n).map((v, i) => [x(i), y(v)]);
    const defs = el('defs', {}, svg), grad = el('linearGradient', { id: 'fp-degrade', x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
    el('stop', { offset: '0%', 'stop-color': C.serie1, 'stop-opacity': 0.16 }, grad); el('stop', { offset: '100%', 'stop-color': C.serie1, 'stop-opacity': 0 }, grad);
    el('path', { d: `${lisse(ptsC)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`, fill: 'url(#fp-degrade)' }, svg);
    if (ptsP.length) el('path', { d: lisse(ptsP), fill: 'none', stroke: C.precedent, 'stroke-width': 1.5, 'stroke-linecap': 'round' }, svg);
    tracer(el('path', { d: lisse(ptsC), fill: 'none', stroke: C.serie1, 'stroke-width': 2.25, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg));
    // étiquettes sélectives : fin de série et record
    el('circle', { cx: x(n - 1), cy: y(vc[n - 1]), r: 4.5, fill: C.serie1, stroke: '#fff', 'stroke-width': 2 }, svg);
    texte(svg, x(n - 1) + 10, y(vc[n - 1]) + 4, m.fmt(vc[n - 1]), { class: 'bg-etiquette' });
    if (vp[n - 1] != null && Math.abs(y(vc[n - 1]) - y(vp[n - 1])) > 14) texte(svg, x(n - 1) + 10, y(vp[n - 1]) + 4, m.fmt(vp[n - 1]), { class: 'bg-etiquette discret' });
    const iMax = vc.indexOf(Math.max(...vc));
    if (iMax !== n - 1 && iMax > 0) {
      el('circle', { cx: x(iMax), cy: y(vc[iMax]), r: 4, fill: '#fff', stroke: C.serie1, 'stroke-width': 2 }, svg);
      texte(svg, x(iMax), y(vc[iMax]) - 10, `${m.mieux > 0 ? 'Record' : 'Pic'} : ${m.fmt(vc[iMax])}`, { class: 'bg-etiquette', 'text-anchor': iMax > n * 0.85 ? 'end' : 'middle' });
    }
    legende($('legende-hero'), [
      { nom: `${m.lib} · ${ddmm(d8(cour[0].date))} → ${ddmm(d8(cour[cour.length - 1].date))}`, couleur: C.serie1, ligne: true },
      { nom: 'Période précédente', couleur: C.precedent, ligne: true },
      { nom: 'Pluie', evt: 'pluie' }, { nom: 'Jour férié', evt: 'ferie' }]);
    // réticule synchronisé
    const ret = el('line', { class: 'bg-reticule', y1: mg.h, y2: H - mg.b, visibility: 'hidden' }, svg);
    const p1 = el('circle', { r: 4.5, fill: C.serie1, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }, svg);
    const p2 = el('circle', { r: 4, fill: C.precedent, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }, svg);
    const placer = (i: number | null) => {
      if (i == null) { [ret, p1, p2].forEach(e => e.setAttribute('visibility', 'hidden')); return; }
      ret.setAttribute('x1', String(x(i))); ret.setAttribute('x2', String(x(i)));
      p1.setAttribute('cx', String(x(i))); p1.setAttribute('cy', String(y(vc[i])));
      [ret, p1].forEach(e => e.setAttribute('visibility', 'visible'));
      if (vp[i] != null) { p2.setAttribute('cx', String(x(i))); p2.setAttribute('cy', String(y(vp[i]))); p2.setAttribute('visibility', 'visible'); }
    };
    const indexDate = (date: string) => { for (let i = 0; i < n; i++) if (pc[i].jours.some(j => j.date === date)) return i; return null; };
    heroSurvol = date => placer(date == null ? null : indexDate(date));
    const cible = el('rect', { x: mg.g - pas / 2, y: 0, width: larg + pas, height: H, fill: 'transparent' }, svg);
    cible.addEventListener('pointermove', e => {
      const bx = svg.getBoundingClientRect(), px = ((e.clientX - bx.left) / bx.width) * W;
      const i = Math.max(0, Math.min(n - 1, Math.round(((px - mg.g) / larg) * (n - 1))));
      survol(pc[i].jours[0].date); placer(i);
      const dv = variation(vc[i], vp[i], m.mieux), notes: string[] = [];
      pc[i].jours.forEach(j => (evts[j.date] || []).forEach(v => notes.push(v.type === 'pluie' ? `Pluie ${f1(v.mm ?? 0)} mm (${jourCourt(d8(j.date))})` : `${v.libelle} (jour férié)`)));
      const titrePrec = pp[i] ? (etat.granularite === 'jour' ? jourCourt(d8(pp[i].date)) : pp[i].label) : '—';
      montrer(e, pc[i].label, [
        { nom: m.lib, valeur: m.fmt(vc[i]), couleur: C.serie1 },
        { nom: titrePrec, valeur: vp[i] == null ? '—' : m.fmt(vp[i]), couleur: C.precedent },
      ], [dv ? `${dv.texte.replace('▲ ', '+').replace('▼ ', '−')} vs période précédente` : null, ...notes]);
    });
    cible.addEventListener('pointerleave', () => { survol(null); cacher(); });
  }

  // ---------------------------------------------------------------- constats (calculés sur la période)
  function constats() {
    const zone = $('constats'); zone.replaceChildren();
    const { cour } = fenetre();
    const sansEvt = (k: JourFinance) => !(evts[k.date] || []).length;
    const moyMemeJour = (j: JourFinance, filtre: (k: JourFinance) => boolean) => {
      const jd = d8(j.date).getDay();
      const autres = cour.filter(k => d8(k.date).getDay() === jd && k !== j && filtre(k));
      return autres.length ? somme(autres, 'gmv') / autres.length : null;
    };
    const items: { ic: string; titre: string; texte: string }[] = [];
    const pluie = cour.filter(j => (evts[j.date] || []).some(v => v.type === 'pluie'));
    if (pluie.length) {
      const hausses = pluie.map(j => { const r = moyMemeJour(j, sansEvt); return r ? j.gmv / r - 1 : null; }).filter((v): v is number => v != null);
      if (hausses.length) {
        const h = hausses.reduce((a, b) => a + b, 0) / hausses.length;
        const soir = (js: JourFinance[]) => js.reduce((a, j) => a + j.heures.slice(8).reduce((s, v) => s + v, 0), 0) / Math.max(1, js.length);
        const base = soir(cour.filter(sansEvt)), hs = base ? soir(pluie) / base - 1 : 0;
        items.push({ ic: 'M4 14a5 5 0 0 1 4-8 6 6 0 0 1 11 2 4 4 0 0 1-1 8H7M8 19l-1 2M12 19l-1 2M16 19l-1 2',
          titre: `${h >= 0 ? '+' : '−'}${f0(Math.abs(h * 100))} % les jours de pluie`,
          texte: `${pluie.length} jour(s) de pluie sur la période, comparés aux mêmes jours de semaine sans pluie. Le soir (18 h–22 h) : ${hs >= 0 ? '+' : '−'}${f0(Math.abs(hs * 100))} % de commandes.` });
      }
    }
    const feries = cour.filter(j => (evts[j.date] || []).some(v => v.type === 'ferie'));
    if (feries.length) {
      const j = feries[0], r = moyMemeJour(j, sansEvt), e = evts[j.date].find(v => v.type === 'ferie')!;
      items.push({ ic: 'M5 21V4m0 0h11l-2 4 2 4H5', titre: `${e.libelle} : ${r ? `${j.gmv >= r ? '+' : '−'}${f0(Math.abs((j.gmv / r - 1) * 100))} %` : dt(j.gmv)}`,
        texte: `${JOURS_LONGS[d8(j.date).getDay()]} ${ddmm(d8(j.date))} : ${dt(j.gmv)} de volume d’affaires, contre ${r ? dt(r) : '—'} un ${JOURS_LONGS[d8(j.date).getDay()]} ordinaire.` });
    } else {
      const we = cour.filter(j => [0, 6].includes(d8(j.date).getDay())), sem = cour.filter(j => ![0, 6].includes(d8(j.date).getDay()));
      if (we.length && sem.length && somme(sem, 'gmv') > 0) {
        const h = somme(we, 'gmv') / we.length / (somme(sem, 'gmv') / sem.length) - 1;
        items.push({ ic: 'M3 9h18M7 3v4M17 3v4M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
          titre: `${h >= 0 ? '+' : '−'}${f0(Math.abs(h * 100))} % le week-end`, texte: 'Volume moyen d’un samedi ou d’un dimanche, comparé à un jour de semaine.' });
      }
    }
    const meilleur = cour.reduce((a, j) => (j.gmv > a.gmv ? j : a), cour[0]);
    if (meilleur.gmv > 0) {
      const pourquoi = (evts[meilleur.date] || []).map(v => (v.type === 'pluie' ? 'jour de pluie' : 'jour férié'));
      items.push({ ic: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', titre: `Meilleur jour : ${jourCourt(d8(meilleur.date))}`,
        texte: `${dt(meilleur.gmv)} de volume d’affaires, ${f0(meilleur.livrees)} commandes livrées${pourquoi.length ? ` (${pourquoi.join(', ')})` : ''}.` });
    }
    for (const it of items.slice(0, 3)) {
      const d = html('div', 'fp-constat'), ic = html('span', 'ic');
      const svg = el('svg', { viewBox: '0 0 24 24' }, ic); el('path', { d: it.ic }, svg);
      const t = html('div'); t.append(html('strong', undefined, it.titre), document.createTextNode(it.texte));
      d.append(ic, t); zone.appendChild(d);
    }
  }

  // ---------------------------------------------------------------- 2. petits multiples par zone (même échelle)
  function zones() {
    const zone = $('zones'); zone.replaceChildren();
    const { cour, prec } = fenetre();
    const series = FP.zones.map(z => ({ z, v: cour.map(j => j.zones[String(z.id)] ?? 0), p: prec.reduce((a, j) => a + (j.zones[String(z.id)] ?? 0), 0) }));
    const ymax = Math.max(1, ...series.flatMap(s => s.v)) * 1.06;
    series.forEach(s => {
      const carte = html('div', 'fp-zone'), tete = html('div', 'tete');
      const total = s.v.reduce((a, b) => a + b, 0), n = s.v.length, dv = variation(total, s.p, 1);
      tete.appendChild(html('span', 'nom', s.z.nom));
      if (dv) { const delta = html('span', 'bg-delta', dv.texte); delta.dataset.sens = dv.sens; tete.appendChild(delta); }
      const moyenne = `${dt(total / Math.max(1, n))} par jour en moyenne`;
      const lecture = html('div', 'lecture', moyenne), hote = html('div');
      carte.append(tete, html('div', 'val', dt(total)), hote, lecture); zone.appendChild(carte);
      const W = Math.max(160, hote.clientWidth || carte.clientWidth - 28), H = 74;
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${s.z.nom} : volume par jour` }, hote);
      const x = (i: number) => 2 + (i * (W - 4)) / Math.max(1, n - 1), y = (v: number) => H - 4 - (v / ymax) * (H - 10);
      el('line', { class: 'bg-base', x1: 0, x2: W, y1: y(0), y2: y(0) }, svg);
      const pts = s.v.map((v, i) => [x(i), y(v)]);
      el('path', { d: `${lisse(pts)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`, fill: C.serie1, opacity: 0.1 }, svg);
      el('path', { d: lisse(pts), fill: 'none', stroke: C.serie1, 'stroke-width': 1.75 }, svg);
      const ret = el('line', { class: 'bg-reticule', y1: 2, y2: H - 4, visibility: 'hidden' }, svg);
      const pt = el('circle', { r: 3.5, fill: C.serie1, stroke: '#fff', 'stroke-width': 1.5, visibility: 'hidden' }, svg);
      abonnes.push(date => {
        const i = date == null ? -1 : cour.findIndex(j => j.date === date);
        if (i < 0) { ret.setAttribute('visibility', 'hidden'); pt.setAttribute('visibility', 'hidden'); lecture.textContent = moyenne; return; }
        ret.setAttribute('x1', String(x(i))); ret.setAttribute('x2', String(x(i))); pt.setAttribute('cx', String(x(i))); pt.setAttribute('cy', String(y(s.v[i])));
        ret.setAttribute('visibility', 'visible'); pt.setAttribute('visibility', 'visible');
        lecture.textContent = `${jourCourt(d8(cour[i].date))} : ${dt(s.v[i])}`;
      });
      const cible = el('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }, svg);
      cible.addEventListener('pointermove', e => {
        const bx = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((((e.clientX - bx.left) / bx.width) * W - 2) / ((W - 4) / Math.max(1, n - 1)))));
        survol(cour[i].date);
      });
      cible.addEventListener('pointerleave', () => survol(null));
    });
  }

  // ---------------------------------------------------------------- 3a. cascade : de l'encaissé à la contribution nette
  function donneesCascade() {
    const { cour } = fenetre();
    const gmv = somme(cour, 'gmv'), com = somme(cour, 'commission'), frais = somme(cour, 'frais'), rem = somme(cour, 'remuneration');
    return [{ l: ['Encaissé', 'clients'], v: gmv + frais, t: 'total' }, { l: ['Part', 'commerçants'], v: -(gmv - com), t: 'baisse' },
      { l: ['Rémunération', 'coursiers'], v: -rem, t: 'baisse' }, { l: ['Contribution', 'nette'], v: com + frais - rem, t: 'resultat' }];
  }
  function cascade(p: HTMLElement) {
    const zone = p.querySelector<HTMLElement>('[data-zone]')!, W = Math.max(280, zone.clientWidth), H = 280, mg = { h: 26, d: 8, b: 44, g: 46 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Cascade des flux' }); zone.replaceChildren(svg);
    const et = donneesCascade(), enc = Math.max(et[0].v, 1e-9), ticks = graduations(enc, 4), ymax = ticks[ticks.length - 1];
    const bande = (W - mg.g - mg.d) / et.length, larg = Math.min(64, bande * 0.56), y = (v: number) => H - mg.b - (v / ymax) * (H - mg.h - mg.b);
    const grille = el('g', { class: 'bg-grille' }, svg), axe = el('g', { class: 'bg-axe' }, svg);
    ticks.forEach(t => { if (t > 0) el('line', { x1: mg.g, x2: W - mg.d, y1: y(t), y2: y(t) }, grille); texte(axe, mg.g - 8, y(t) + 4, compact(t), { 'text-anchor': 'end' }); });
    let niveau = 0; const g = el('g', {}, svg);
    et.forEach((e, i) => {
      const x = mg.g + i * bande + (bande - larg) / 2; let haut: number, bas: number;
      if (e.t === 'baisse') { haut = niveau; bas = niveau + e.v; niveau = bas; } else { haut = Math.max(0, e.v); bas = Math.min(0, e.v); niveau = e.v; }
      const coul = e.t === 'total' ? C.encre : e.t === 'resultat' ? (e.v < 0 ? C.danger : C.resultat) : C.deduction;
      const grp = el('g', { class: 'bg-marque' }, g);
      el('path', { d: colonne(x, y(haut), larg, Math.max(1.5, y(bas) - y(haut)), true), fill: coul }, grp);
      el('rect', { x: mg.g + i * bande, y: mg.h, width: bande, height: H - mg.h - mg.b, fill: 'transparent' }, grp);
      if (i < et.length - 1) el('line', { x1: x + larg, x2: mg.g + (i + 1) * bande + (bande - larg) / 2, y1: y(niveau), y2: y(niveau), stroke: C.neutre, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svg);
      const pct = `${f0((Math.abs(e.v) / enc) * 100)} %`;
      const mt = (v: number) => (W < 520 ? compact(v) : dt(v));
      if (e.t === 'baisse') texte(svg, x + larg / 2, y(bas) + 16, `−${mt(-e.v)}`, { class: 'bg-etiquette', 'text-anchor': 'middle' });
      else texte(svg, x + larg / 2, y(haut) - 8, (e.v < 0 ? '−' : '') + mt(Math.abs(e.v)), { class: 'bg-etiquette', 'text-anchor': 'middle' });
      if (W < 520) {
        const court = ['Encaissé', 'Commerces', 'Coursiers', 'Résultat'][i];
        texte(axe, x + larg / 2, i % 2 ? H - 10 : H - 26, i > 0 ? `${court} ${pct}` : court, { 'text-anchor': 'middle' });
      } else {
        texte(axe, x + larg / 2, H - 26, e.l[0], { 'text-anchor': 'middle' });
        texte(axe, x + larg / 2, H - 12, i > 0 ? `${e.l[1]} · ${pct}` : e.l[1], { 'text-anchor': 'middle' });
      }
      survolMarque(g, grp, ev => montrer(ev, e.l.join(' '), [{ nom: 'Montant', valeur: (e.v < 0 ? '−' : '') + dt3(Math.abs(e.v)), couleur: coul, rond: true }], `${pct} de l’encaissé`));
    });
    el('line', { class: 'bg-base', x1: mg.g, x2: W - mg.d, y1: y(0), y2: y(0) }, svg);
  }

  // ---------------------------------------------------------------- 3b. carte de chaleur jour × heure
  function grilleChaleur() {
    const { cour } = fenetre(), som = Array.from({ length: 7 }, () => Array<number>(13).fill(0)), nb = Array<number>(7).fill(0);
    cour.forEach(j => { const d = (d8(j.date).getDay() + 6) % 7; nb[d]++; j.heures.forEach((v, h) => { som[d][h] += v; }); });
    return som.map((l, d) => l.map(v => (nb[d] ? v / nb[d] : 0)));
  }
  function chaleur(p: HTMLElement) {
    const zone = p.querySelector<HTMLElement>('[data-zone]')!, W = Math.max(320, zone.clientWidth), g0 = 40, h0 = 22, ligneH = 30;
    const H = h0 + 7 * ligneH + 4, col = (W - g0) / 13;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Commandes par jour de semaine et par heure' }); zone.replaceChildren(svg);
    const gr = grilleChaleur(), max = Math.max(1e-9, ...gr.flat());
    const noms = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], axe = el('g', { class: 'bg-axe' }, svg);
    for (let h = 0; h < 13; h++) if (h % 2 === 0) texte(axe, g0 + h * col + col / 2, 14, `${10 + h} h`, { 'text-anchor': 'middle' });
    const g = el('g', {}, svg);
    gr.forEach((l, d) => {
      texte(axe, g0 - 8, h0 + d * ligneH + ligneH / 2 + 4, noms[d], { 'text-anchor': 'end' });
      l.forEach((v, h) => {
        const k = Math.min(RAMPE.length - 1, Math.floor((v / max) * (RAMPE.length - 0.001)));
        const grp = el('g', { class: 'bg-marque' }, g);
        el('rect', { x: g0 + h * col + 1, y: h0 + d * ligneH + 1, width: col - 2, height: ligneH - 2, rx: 5, fill: RAMPE[k] }, grp);
        if (col > 30) texte(grp, g0 + h * col + col / 2, h0 + d * ligneH + ligneH / 2 + 4, f1(v).replace(',0', ''),
          { 'text-anchor': 'middle', style: `font-size:10.5px;font-weight:700;fill:${k >= 4 ? '#fff' : '#3a3d42'}` });
        survolMarque(g, grp, ev => montrer(ev, `${JOURS_LONGS[(d + 1) % 7]} · ${10 + h} h – ${11 + h} h`, [{ nom: 'Commandes en moyenne', valeur: f1(v), couleur: RAMPE[k], rond: true }]));
      });
    });
    const leg = html('div', 'fp-chaleur-legende');
    leg.append(html('span', undefined, 'Calme'), html('span', 'rampe'), html('span', undefined, `Rush (${f1(max)} commandes/h)`));
    zone.appendChild(leg);
  }

  // ---------------------------------------------------------------- 4. commerces
  function commerces(p: HTMLElement) {
    const zone = p.querySelector<HTMLElement>('[data-zone]')!; zone.replaceChildren();
    const { cour, prec } = fenetre(), total = Math.max(1e-9, somme(cour, 'gmv'));
    const lignes = FP.partenaires.map(q => {
      const s = cour.map(j => j.partenaires[String(q.id)] ?? 0), t = s.reduce((a, b) => a + b, 0);
      return { q, s, t, tp: prec.reduce((a, j) => a + (j.partenaires[String(q.id)] ?? 0), 0) };
    }).sort((a, b) => b.t - a.t);
    const vues = etat.tousCommerces ? lignes : lignes.slice(0, 8);
    $('note-commerces').textContent = `${lignes.length} commerces · les 5 premiers font ${f0((lignes.slice(0, 5).reduce((a, l) => a + l.t, 0) / total) * 100)} % du volume`;
    const voir = $('voir-tout');
    voir.hidden = lignes.length <= 8;
    voir.textContent = etat.tousCommerces ? 'Voir les 8 premiers' : `Voir les ${lignes.length}`;
    const t = html('table', 'fp-table'), th = html('thead'), tr = html('tr');
    [['', 'rang'], ['Commerce', ''], ['Tendance', 'masquable'], ['Volume d’affaires', 'n'], ['Part du total', 'n masquable'], ['vs période préc.', 'n']]
      .forEach(([l, c]) => tr.appendChild(html('th', c || undefined, l)));
    th.appendChild(tr); t.appendChild(th);
    const tb = html('tbody'), maxPart = Math.max(1e-9, ...lignes.map(l => l.t)) / total;
    vues.forEach((l, i) => {
      const r = html('tr'), c1 = html('td', 'nom'), c2 = html('td', 'masquable');
      c1.append(html('strong', undefined, l.q.nom), html('small', undefined, `${l.q.categorie} · ${l.q.zone}`));
      const w = 120, h = 28, svg = el('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, 'aria-hidden': 'true' }, c2);
      const hebdo: number[] = [];
      for (let k = 0; k < l.s.length; k += 7) hebdo.push(l.s.slice(k, k + 7).reduce((a, b) => a + b, 0) / Math.min(7, l.s.length - k));
      const serieT = l.s.length > 14 ? hebdo : l.s, mx = Math.max(...serieT, 1);
      const pts = serieT.map((v, k) => [3 + (k * (w - 6)) / Math.max(1, serieT.length - 1), h - 3 - (v / mx) * (h - 8)]);
      el('path', { d: lisse(pts), fill: 'none', stroke: '#A9ACB2', 'stroke-width': 1.5 }, svg);
      el('circle', { cx: pts[pts.length - 1][0], cy: pts[pts.length - 1][1], r: 2.8, fill: C.serie1 }, svg);
      const c4 = html('td', 'n masquable'), part = html('div', 'fp-part'), jauge = html('span', 'fp-jauge'), bi = html('i');
      bi.style.width = `${((l.t / total) / maxPart) * 100}%`; jauge.appendChild(bi);
      part.append(html('span', undefined, `${f1((l.t / total) * 100)} %`), jauge); c4.appendChild(part);
      const c5 = html('td', 'n'), dv = variation(l.t, l.tp, 1);
      if (dv) { const sp = html('span', 'fp-variation', dv.texte); sp.dataset.sens = dv.sens; c5.appendChild(sp); } else c5.textContent = l.t > 0 ? 'nouveau' : '—';
      r.append(html('td', 'rang', String(i + 1)), c1, c2, html('td', 'n', dt(l.t)), c4, c5); tb.appendChild(r);
    });
    t.appendChild(tb); zone.appendChild(t);
  }

  // ---------------------------------------------------------------- 5. cash et écarts
  function statutCash(c: { cash: number; heures: number }) {
    if (c.cash > FP.seuilCash || c.heures > 48) return { l: 'Dépassé', i: '⛔', c: C.danger };
    if (c.cash > FP.seuilCash * 0.7 || c.heures > 24) return { l: 'À surveiller', i: '⚠', c: C.accent };
    return { l: 'Normal', i: '', c: C.neutre };
  }
  function cash(p: HTMLElement) {
    const zone = p.querySelector<HTMLElement>('[data-zone]')!;
    if (!FP.coursiers.length) { zone.replaceChildren(html('p', 'bg-sous-titre', 'Aucun cash en circulation : tous les encaissements sont déposés.')); return; }
    const W = Math.max(300, zone.clientWidth), hl = 32, gNom = 78, epa = 16, etroit = W < 500, dCol = etroit ? 56 : 128;
    const lignes = FP.coursiers.slice(0, 8), H = lignes.length * hl + 30;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Cash détenu par coursier' }); zone.replaceChildren(svg);
    const max = Math.max(FP.seuilCash * 1.15, ...lignes.map(c => c.cash)), xs = (v: number) => gNom + (v / max) * (W - gNom - dCol - 64);
    el('line', { x1: xs(FP.seuilCash), x2: xs(FP.seuilCash), y1: 14, y2: H - 4, stroke: C.danger, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svg);
    texte(svg, xs(FP.seuilCash), 9, `Seuil d’alerte ${f0(FP.seuilCash)} DT`, { class: 'bg-etiquette', 'text-anchor': 'middle', style: `fill:${C.danger};font-size:10.5px` });
    const g = el('g', {}, svg);
    lignes.forEach((c, i) => {
      const yy = 22 + i * hl, s = statutCash(c), grp = el('g', { class: 'bg-marque' }, g);
      texte(grp, gNom - 10, yy + epa / 2 + 4, c.nom, { class: 'bg-etiquette', 'text-anchor': 'end', style: 'font-weight:600' });
      el('path', { d: barreH(gNom, yy, xs(c.cash) - gNom, epa), fill: s.c }, grp);
      texte(grp, xs(c.cash) + 8, yy + epa / 2 + 4, dt(c.cash), { class: 'bg-etiquette' });
      const st = texte(grp, W - 4, yy + epa / 2 + 4, etroit ? `${s.i ? s.i + ' ' : ''}${anc(c.heures)}` : `${s.i ? s.i + ' ' : ''}${s.l} · ${anc(c.heures)}`, { class: 'bg-etiquette' + (s.i ? '' : ' discret'), 'text-anchor': 'end' });
      if (s.l === 'Dépassé') st.setAttribute('style', `fill:${C.danger}`);
      if (s.l === 'À surveiller') st.setAttribute('style', 'fill:#7A4D00');
      el('rect', { x: 0, y: yy - 7, width: W, height: hl, fill: 'transparent' }, grp);
      survolMarque(g, grp, ev => montrer(ev, c.nom, [{ nom: 'Cash détenu', valeur: dt3(c.cash), couleur: s.c, rond: true }, { nom: 'Plus ancien encaissement', valeur: `il y a ${anc(c.heures)}` }], `${s.l} · seuils ${f0(FP.seuilCash)} DT / 48 h`));
    });
    const tot = FP.coursiers.reduce((a, c) => a + c.cash, 0);
    const q = html('p', 'bg-sous-titre', `Total en circulation : ${dt3(tot)} · ${FP.coursiers.length} coursier(s)`); q.style.margin = '8px 4px 0'; zone.appendChild(q);
  }
  function ecarts(p: HTMLElement) {
    const zone = p.querySelector<HTMLElement>('[data-zone]')!, W = Math.max(280, zone.clientWidth), H = 240, mg = { h: 22, d: 8, b: 30, g: 46 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Écarts de caisse par semaine' }); zone.replaceChildren(svg);
    const E = FP.ecarts, lim = graduations(Math.max(...E.map(e => Math.max(-e.manque, e.surplus)), 1), 2).slice(-1)[0];
    const y = (v: number) => mg.h + ((lim - v) / (2 * lim)) * (H - mg.h - mg.b), bande = (W - mg.g - mg.d) / Math.max(1, E.length), larg = Math.min(24, bande * 0.5);
    const grille = el('g', { class: 'bg-grille' }, svg), axe = el('g', { class: 'bg-axe' }, svg);
    [lim, lim / 2, 0, -lim / 2, -lim].forEach(t => { if (t !== 0) el('line', { x1: mg.g, x2: W - mg.d, y1: y(t), y2: y(t) }, grille); texte(axe, mg.g - 8, y(t) + 4, (t < 0 ? '−' : t > 0 ? '+' : '') + f0(Math.abs(t)), { 'text-anchor': 'end' }); });
    const g = el('g', {}, svg);
    E.forEach((e, i) => {
      const x = mg.g + i * bande + (bande - larg) / 2, grp = el('g', { class: 'bg-marque' }, g);
      if (e.surplus > 0) el('path', { d: colonne(x, y(e.surplus), larg, y(0) - y(e.surplus) - 1, true), fill: C.serie1 }, grp);
      if (e.manque < 0) { el('path', { d: colonne(x, y(0) + 1, larg, y(e.manque) - y(0) - 1, false), fill: C.danger }, grp); texte(svg, x + larg / 2, y(e.manque) + 15, `−${f1(-e.manque)}`, { class: 'bg-etiquette', 'text-anchor': 'middle' }); }
      texte(axe, x + larg / 2, H - 10, e.semaine, { 'text-anchor': 'middle' });
      el('rect', { x: mg.g + i * bande, y: mg.h, width: bande, height: H - mg.h - mg.b, fill: 'transparent' }, grp);
      survolMarque(g, grp, ev => montrer(ev, `Semaine du ${ddmm(d8(e.lundi))}`, [{ nom: 'Manques', valeur: dt3(e.manque), couleur: C.danger }, { nom: 'Surplus', valeur: dt3(e.surplus), couleur: C.serie1 }], `${e.avecEcart} dépôt(s) avec écart sur ${e.depots}`));
    });
    el('line', { class: 'bg-base', x1: mg.g, x2: W - mg.d, y1: y(0), y2: y(0) }, svg);
    legende(p.querySelector<HTMLElement>('[data-legende]')!, [{ nom: 'Manque (moins déposé qu’attendu)', couleur: C.danger }, { nom: 'Surplus', couleur: C.serie1 }]);
  }

  // ---------------------------------------------------------------- vues tableau (accessibilité, export visuel)
  function tableau(entetes: string[], lignes: (string | number)[][]) {
    const div = html('div', 'bg-defile'), t = html('table', 'bg-tableau'), tr = html('tr');
    entetes.forEach((h, i) => tr.appendChild(html('th', i ? 'n' : undefined, h)));
    const thead = html('thead'); thead.appendChild(tr); t.appendChild(thead);
    const tb = html('tbody');
    lignes.forEach(l => { const r = html('tr'); l.forEach((c, i) => r.appendChild(html('td', i ? 'n' : undefined, String(c)))); tb.appendChild(r); });
    t.appendChild(tb); div.appendChild(t); return div;
  }
  const TABLEAUX: Record<string, () => HTMLElement> = {
    cascade: () => tableau(['Étape', 'Montant'], donneesCascade().map(e => [e.l.join(' '), (e.v < 0 ? '−' : '') + dt3(Math.abs(e.v))])),
    chaleur: () => tableau(['Jour', ...Array.from({ length: 13 }, (_, h) => `${10 + h} h`)], grilleChaleur().map((l, d) => [JOURS_LONGS[(d + 1) % 7], ...l.map(v => f1(v))])),
    cash: () => tableau(['Coursier', 'Cash détenu', 'Ancienneté', 'État'], FP.coursiers.map(c => [c.nom, dt3(c.cash), anc(c.heures), statutCash(c).l])),
    ecarts: () => tableau(['Semaine', 'Manques', 'Surplus', 'Dépôts'], FP.ecarts.map(e => [e.semaine, dt3(e.manque), dt3(e.surplus), e.depots])),
  };
  const GRAPHES: Record<string, (p: HTMLElement) => void> = { cascade, chaleur, commerces, cash, ecarts };

  function rendre() {
    abonnes.length = 0; abonnes.push(date => heroSurvol?.(date));
    filtres(); metriques(); hero(); constats(); zones();
    racine.querySelectorAll<HTMLElement>('[data-graphe]').forEach(p => {
      const cle = p.dataset.graphe!;
      if (etat.tableaux[cle] && TABLEAUX[cle]) p.querySelector<HTMLElement>('[data-zone]')!.replaceChildren(TABLEAUX[cle]());
      else GRAPHES[cle]?.(p);
    });
  }

  racine.querySelectorAll<HTMLButtonElement>('[data-fp="granularite"] button').forEach(b => ecouter(b, 'click', () => {
    etat.granularite = b.dataset.g ?? 'jour';
    racine.querySelectorAll('[data-fp="granularite"] button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    hero();
  }));
  racine.querySelectorAll<HTMLButtonElement>('.bg-bascule').forEach(b => ecouter(b, 'click', () => {
    if (b.dataset.fp === 'voir-tout') { etat.tousCommerces = !etat.tousCommerces; commerces(b.closest<HTMLElement>('[data-graphe]')!); return; }
    const cle = b.dataset.tableau || b.closest<HTMLElement>('[data-graphe]')!.dataset.graphe!;
    etat.tableaux[cle] = !etat.tableaux[cle]; b.setAttribute('aria-pressed', String(etat.tableaux[cle])); b.textContent = etat.tableaux[cle] ? 'Graphique' : 'Tableau';
    rendre();
  }));
  let minuterie: number | undefined;
  ecouter(window, 'resize', () => { window.clearTimeout(minuterie); minuterie = window.setTimeout(() => { animer = false; rendre(); animer = true; }, 150); });
  nettoyages.push(() => window.clearTimeout(minuterie));

  let actif = true;
  nettoyages.push(() => { actif = false; });
  rendre();
  void document.fonts?.ready.then(() => { if (actif) { animer = false; rendre(); animer = true; } });

  return () => nettoyages.forEach(f => f());
}
