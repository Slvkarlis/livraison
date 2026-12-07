import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { ProspectVue } from '../api';
import { distanceKm, pointValide, polygoneCercle, type CercleCarte, type PoiCarte, type PointCarte } from '../suivi';
import { IconeIa, ilYa } from './DecouverteIa';
import { EmailInvitation, type EtatEmail } from './EmailInvitation';
import { categorie, estNouveau, STATUTS_PROSPECT, statutProspect } from './prospects';
import { Modale } from './ui';

// Meme moteur que les autres cartes (MapLibre) : charge seulement a l'ouverture d'une fiche.
const CarteMission = lazy(() => import('./CarteMission'));

const RAYON_M = 500;
const FMT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const nombre = (v: number, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const SOURCES: Record<string, string> = {
  OPENSTREETMAP: 'OpenStreetMap', PARTENAIRE_RECOMMANDE: 'Partenaire recommandé', SAISIE_TERRAIN: 'Saisie terrain',
  IMPORT_AUTORISE: 'Import autorisé', REGISTRE_COMMERCE: 'Registre du commerce',
};

/** Points de chaque critère dans la règle lisible (base 50), identique à ProspectionService.score. */
export function pointsRegle(c: ProspectVue['contexte']) {
  return {
    clients: Math.min(20, c.clientsZone / 5),
    couverture: Math.max(0, 20 - c.couvertureZonePct / 5),
    concurrents: -Math.min(25, 5 * c.concurrentsProches),
    distance: -Math.min(10, 2 * c.distanceClientsKm),
  };
}

/** Horaires OpenStreetMap (« Mo-Sa 07:00-20:00; Su off ») en français, une ligne par règle. */
export function horairesFr(h: string): string[] {
  const jours: Record<string, string> = { Mo: 'lun.', Tu: 'mar.', We: 'mer.', Th: 'jeu.', Fr: 'ven.', Sa: 'sam.', Su: 'dim.', PH: 'jours fériés' };
  return h.split(';').map(r => r.trim()).filter(Boolean).map(r => r
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, j => jours[j])
    .replace(/(\S)-(\S)/g, '$1 – $2')
    .replace(/\boff\b/g, 'fermé')
    .replace(/^24\/7$/, 'tous les jours, 24 h sur 24'));
}

const lienOsm = (p: ProspectVue) => p.osmId && /^(node|way|relation)\/\d+$/.test(p.osmId)
  ? 'https://www.openstreetmap.org/' + p.osmId
  : `https://www.openstreetmap.org/?mlat=${p.latitude.toFixed(6)}&mlon=${p.longitude.toFixed(6)}#map=18/${p.latitude.toFixed(6)}/${p.longitude.toFixed(6)}`;
const lienSite = (s: string | null) => s && /^https?:\/\/[^\s]+$/i.test(s) ? s : null;
const lienTel = (t: string) => 'tel:' + t.replace(/[^\d+]/g, '');

function JaugeScore({ score }: { score: number | null }) {
  const s = score == null ? null : Math.round(score);
  const palier = s == null ? 'neutre' : s >= 70 ? 'fort' : s >= 40 ? 'moyen' : 'neutre';
  return (
    <div className={'fp-jauge pv-palier-' + palier} style={{ ['--pct' as string]: (s ?? 0) + '%' }} role="img"
      aria-label={s == null ? 'Pas encore de score' : `Score ${s} sur 100`}>
      <span><b>{s ?? '—'}</b><small>/ 100</small></span>
    </div>
  );
}

function Critere({ titre, valeur, aide, points }: { titre: string; valeur: string; aide: string; points?: number }) {
  const sens = points == null ? 'neutre' : points > 0.05 ? 'plus' : points < -0.05 ? 'moins' : 'neutre';
  const largeur = points == null ? 0 : Math.min(50, Math.abs(points) / 25 * 50);
  return (
    <li className={'fp-critere ' + sens}>
      <div className="fp-critere-tete"><span>{titre}</span><b>{valeur}</b></div>
      {points != null && <>
        <div className="fp-barre" aria-hidden="true"><i style={{ width: largeur + '%', [points >= 0 ? 'left' : 'right']: '50%' }} /></div>
        <small className="fp-points">{points > 0.05 ? '+' : points < -0.05 ? '−' : ''}{nombre(Math.abs(points))} pt{Math.abs(points) >= 2 ? 's' : ''}</small>
      </>}
      <p>{aide}</p>
    </li>
  );
}

/**
 * Fiche d'un commerce suggéré : coordonnées, pourquoi ce score, voisins de même catégorie sur une carte.
 * onEnvoye : ajoute l'onglet « Email » (invitation proposée par l'IA) ; appelé après l'envoi pour recharger la liste.
 */
export function FicheProspect({ prospect: p, tous, onFermer, onStatut, onEnvoye, ongletInitial = 'fiche' }: {
  prospect: ProspectVue; tous: ProspectVue[]; onFermer: () => void; onStatut?: (p: ProspectVue, statut: string) => void;
  onEnvoye?: () => Promise<void>; ongletInitial?: 'fiche' | 'email';
}) {
  const [onglet, setOnglet] = useState(onEnvoye ? ongletInitial : 'fiche');
  const [emailOuvert, setEmailOuvert] = useState(onglet === 'email');
  const [etatEmail, setEtatEmail] = useState<EtatEmail>('vide');
  const [quitter, setQuitter] = useState(false);
  // Clic à l'extérieur, Échap ou croix : un email non envoyé demande confirmation ; pendant l'envoi, la fiche reste ouverte.
  const demanderFermeture = () => {
    if (etatEmail === 'envoi') return;
    if (etatEmail === 'brouillon') setQuitter(q => !q);
    else onFermer();
  };
  const continuer = useRef<HTMLButtonElement>(null);
  // Après le clic : sinon le navigateur retire aussitôt le focus du bouton
  useEffect(() => {
    if (!quitter) return;
    const t = setTimeout(() => continuer.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [quitter]);
  useEffect(() => {
    if (etatEmail === 'vide') return;
    const avertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [etatEmail]);

  const voisins = useMemo(() => tous
    .filter(x => x.id !== p.id && x.categorie === p.categorie && pointValide(x.longitude, x.latitude))
    .map(x => ({ x, m: distanceKm([p.longitude, p.latitude], [x.longitude, x.latitude]) * 1000 }))
    .filter(v => v.m < RAYON_M).sort((a, b) => a.m - b.m), [tous, p.id, p.categorie, p.latitude, p.longitude]);
  const carteOk = pointValide(p.longitude, p.latitude);
  const cercles = useMemo<CercleCarte[]>(() => carteOk ? [{ id: 'rayon', centre: [p.longitude, p.latitude], rayonMetres: RAYON_M, actif: true,
    titre: 'Rayon de concurrence', lignes: [`${RAYON_M} m autour de ${p.nom}`] }] : [], [carteOk, p.longitude, p.latitude, p.nom]);
  // Cadrage un peu plus serré que le cercle : la carte est inclinée, le cercle reste visible en entier.
  const cadrage = useMemo(() => carteOk ? { cle: 'fiche-' + p.id, points: polygoneCercle([p.longitude, p.latitude], RAYON_M * 0.66) } : undefined, [carteOk, p.id, p.longitude, p.latitude]);
  const poi = useMemo<PoiCarte[]>(() => carteOk ? [
    { id: 'p' + p.id, type: 'commerce', position: [p.longitude, p.latitude], titre: p.nom, lignes: ['Le commerce de cette fiche'], lie: true },
    ...voisins.slice(0, 40).map(({ x, m }) => ({ id: 'v' + x.id, type: 'commerce' as const, position: [x.longitude, x.latitude] as PointCarte, titre: x.nom,
      lignes: [`${Math.round(m)} m · ${statutProspect(x.statut).libelle}`, x.score == null ? 'sans score' : `score ${Math.round(x.score)}`], actif: false })),
  ] : [], [carteOk, p, voisins]);

  const c = p.contexte;
  const pts = pointsRegle(c);
  const regle = Math.round(Math.max(0, Math.min(100, 50 + pts.clients + pts.couverture + pts.concurrents + pts.distance)));
  const modeleIa = p.scoreModele?.startsWith('ia:');
  const osm = p.source === 'OPENSTREETMAP';
  const nouveau = estNouveau(p);
  const statut = statutProspect(p.statut);
  const site = lienSite(p.siteWeb);
  const horaires = p.horaires ? horairesFr(p.horaires) : [];

  return (
    <Modale titre={p.nom} onFermer={demanderFermeture} classe="fiche-prospect">
      <div className="fp-entete">
        <span className={'pv-initiale' + (nouveau ? ' ia' : '')}>{p.nom.trim().charAt(0).toUpperCase()}</span>
        <div>
          <p className="fp-sous-titre">{categorie(p.categorie)}{p.zone && <> · {p.zone}</>}</p>
          <div className="fp-pastilles">
            <span className={'badge ton-' + statut.ton}>{statut.libelle}</span>
            {nouveau && <span className="ia-nouveau"><IconeIa taille={14} />Nouveau</span>}
            <span className={'fp-source' + (osm ? ' osm' : '')}>{osm ? 'Commerce réel · OpenStreetMap' : SOURCES[p.source] ?? p.source}</span>
          </div>
        </div>
      </div>

      {onEnvoye && <div className="segments-bar fp-onglets" role="tablist" aria-label="Fiche du commerce">
        <button type="button" role="tab" aria-selected={onglet === 'fiche'} className={'segment-btn' + (onglet === 'fiche' ? ' actif' : '')} onClick={() => setOnglet('fiche')}>Fiche</button>
        <button type="button" role="tab" aria-selected={onglet === 'email'} className={'segment-btn' + (onglet === 'email' ? ' actif' : '')} onClick={() => { setOnglet('email'); setEmailOuvert(true); }}>Email</button>
      </div>}
      {/* Reste monté une fois ouvert : revenir à la fiche ne perd pas le texte */}
      {onEnvoye && emailOuvert && <div hidden={onglet !== 'email'}><EmailInvitation prospect={p} onEtat={setEtatEmail} onEnvoye={onEnvoye} /></div>}
      {quitter && etatEmail === 'brouillon' && <div className="em-quitter" onMouseDown={e => { if (e.target === e.currentTarget) setQuitter(false); }}>
        <div role="alertdialog" aria-modal="true" aria-labelledby="em-quitter-titre" aria-describedby="em-quitter-texte">
          <h3 id="em-quitter-titre">Quitter sans envoyer ?</h3>
          <p id="em-quitter-texte">L’email pour {p.nom} n’est pas parti. Si vous quittez, le texte sera perdu.</p>
          <div className="pied-modale">
            <button type="button" className="bouton secondaire" onClick={onFermer}>Quitter</button>
            <button type="button" className="bouton" ref={continuer} onClick={() => setQuitter(false)}>Continuer l’email</button>
          </div>
        </div>
      </div>}

      {onglet === 'fiche' && <>
      <div className="fp-grille">
        <section className="fp-bloc fp-score">
          <h3>Potentiel</h3>
          <JaugeScore score={p.score} />
          <p className="fp-modele">{p.score == null ? 'Pas encore noté' : modeleIa ? <><IconeIa taille={16} /> Modèle d’IA ({p.scoreModele!.slice(3)})</> : 'Règle lisible (service d’IA indisponible)'}</p>
          <p className="discret">Probabilité estimée qu’il accepte de devenir partenaire. Modèle entraîné sur un historique simulé : un ordre de priorité, pas une décision.</p>
        </section>

        <section className="fp-bloc">
          <h3>Contact</h3>
          <dl className="fp-infos">
            <dt>Adresse</dt><dd>{p.adresse || <span className="discret">non renseignée</span>}</dd>
            <dt>Téléphone</dt><dd>{p.telephone ? <a href={lienTel(p.telephone)}>{p.telephone}</a> : <span className="discret">non renseigné</span>}</dd>
            <dt>Site web</dt><dd>{site ? <a href={site} target="_blank" rel="noopener noreferrer">{site.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')}</a> : <span className="discret">non renseigné</span>}</dd>
            <dt>Horaires</dt><dd>{horaires.length ? horaires.map((h, i) => <span key={i} className="fp-horaire">{h}</span>) : <span className="discret">non renseignés</span>}</dd>
          </dl>
          {osm && !p.telephone && !p.siteWeb && !p.horaires && <p className="discret">OpenStreetMap n’a pas ces informations pour ce commerce : à compléter lors du premier contact.</p>}
          <a className="fp-lien" href={lienOsm(p)} target="_blank" rel="noopener noreferrer">{osm ? 'Voir sur OpenStreetMap' : 'Situer sur OpenStreetMap'} ↗</a>
        </section>
      </div>

      <section className="fp-bloc">
        <h3>Pourquoi ce score</h3>
        <p className="discret">Les critères du score, relevés à l’ajout du commerce. Barres : points de la règle lisible (base 50, résultat {regle} / 100){modeleIa ? ' ; le modèle d’IA pèse les mêmes critères, catégorie comprise, avec des poids appris' : ''}.</p>
        <ul className="fp-criteres">
          <Critere titre="Clients actifs dans la zone" valeur={nombre(c.clientsZone, 0)} points={pts.clients} aide="Clients ayant commandé dans la zone ces 60 derniers jours : plus il y en a, plus le commerce aura de commandes." />
          <Critere titre="Couverture de la zone" valeur={nombre(c.couvertureZonePct) + ' %'} points={pts.couverture} aide="Part de la zone déjà servie par nos partenaires : faible, il reste de la place." />
          <Critere titre={`Concurrents à moins de ${RAYON_M} m`} valeur={nombre(c.concurrentsProches, 0)} points={pts.concurrents} aide={'Commerces de même catégorie tout proches : chacun réduit l’intérêt d’en recruter un de plus.' + (osm ? ' Compté à l’ajout du commerce.' : ' Valeur de l’historique simulé.')} />
          <Critere titre="Distance moyenne aux clients" valeur={nombre(c.distanceClientsKm, 2) + ' km'} points={pts.distance} aide="Distance moyenne jusqu’aux adresses livrées de la zone : plus elle est courte, plus la livraison est rapide." />
          <Critere titre="Catégorie" valeur={categorie(p.categorie)} aide={modeleIa ? 'Prise en compte par le modèle d’IA (toutes les catégories ne signent pas aussi souvent).' : 'Prise en compte par le modèle d’IA seulement.'} />
        </ul>
      </section>

      <section className="fp-bloc">
        <h3>Autour du commerce <span className="discret">· {voisins.length} {categorie(p.categorie).toLowerCase()}{voisins.length > 1 ? 's' : ''} à moins de {RAYON_M} m dans la liste</span></h3>
        {carteOk && <div className="mission fp-carte">
          <Suspense fallback={<p className="mission-message" role="status">Chargement de la carte…</p>}>
            <CarteMission cercles={cercles} poi={poi} cadrage={cadrage} legende={`Cercle : ${RAYON_M} m · repère mis en avant : ce commerce · autres : même catégorie`} />
          </Suspense>
        </div>}
        {voisins.length > 0 && <ul className="fp-voisins">
          {voisins.slice(0, 8).map(({ x, m }) => (
            <li key={x.id}><b>{x.nom}</b><span className="discret">{Math.round(m)} m</span><span className={'badge ton-' + statutProspect(x.statut).ton}>{statutProspect(x.statut).libelle}</span></li>
          ))}
          {voisins.length > 8 && <li className="discret">… et {voisins.length - 8} autre(s)</li>}
        </ul>}
      </section>

      <section className="fp-bloc fp-suivi">
        <h3>Suivi</h3>
        <dl className="fp-infos">
          <dt>Ajouté</dt><dd>{p.creeLe ? <>{FMT_DATE.format(new Date(p.creeLe))} <span className="discret">({ilYa(p.creeLe)})</span></> : '—'}{p.decouverteId != null && <span className="discret"> · découverte automatique n° {p.decouverteId}</span>}</dd>
          <dt>Statut depuis</dt><dd>{FMT_DATE.format(new Date(p.statutLe))}</dd>
          {p.commentaire && <><dt>Commentaire</dt><dd>{p.commentaire}</dd></>}
          {!osm && <><dt>Origine</dt><dd className="discret">Source déclarée à l’import : {SOURCES[p.source] ?? p.source}. En démonstration, ces fiches viennent de l’historique simulé.</dd></>}
        </dl>
        {onStatut && (
          <label className="fp-changer">
            <span>Changer le statut</span>
            <select className={'pv-statut ton-' + statut.ton} value={p.statut} onChange={e => onStatut(p, e.target.value)}>
              {Object.entries(STATUTS_PROSPECT).map(([k, v]) => <option key={k} value={k}>{v.libelle}</option>)}
            </select>
          </label>
        )}
      </section>
      {osm && <p className="fp-licence discret">Données © contributeurs OpenStreetMap (licence ODbL).</p>}
      </>}
    </Modale>
  );
}
