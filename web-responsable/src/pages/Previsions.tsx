import { Chiffre, StatHero, StatTuile } from '../composants/luxe';
import { api, type AlerteCouverture, type PrevisionCreneau } from '../api';
import { EnTete, EtatTableau, useDonnees } from '../composants/ui';
import { useCallback, useState } from 'react';
import { FicheProspect } from '../composants/FicheProspect';
import { CommerceProspect, estNouveau, RangProspect, ScoreProspect, statutProspect } from '../composants/prospects';

const HEURES = Array.from({ length: 13 }, (_, i) => 10 + i);
const nombre = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const fourchette = (min: number, max: number) => `${nombre(min)} à ${nombre(max)}`;

/** Grille zone x heure : intensite = commandes prevues, contour = creneau en alerte de couverture. */
function GrillePrevisions({ previsions, alertes }: { previsions: PrevisionCreneau[]; alertes: AlerteCouverture[] }) {
  const zones = [...new Map(previsions.map(p => [p.zoneId, p.zone])).entries()];
  const parCle = new Map(previsions.map(p => [p.zoneId + '-' + p.heure, p]));
  const enAlerte = new Set(alertes.map(a => a.zoneId + '-' + a.heure));
  const max = Math.max(1, ...previsions.map(p => p.commandesPrevues));
  return (
    <div className="grille-prev" role="table" aria-label="Commandes prévues par zone et par heure">
      <div role="row" className="grille-prev-ligne">
        <span role="columnheader" />
        {HEURES.map(h => <span role="columnheader" key={h} className="grille-prev-heure">{h} h</span>)}
      </div>
      {zones.map(([id, nom]) => (
        <div role="row" className="grille-prev-ligne" key={id}>
          <span role="rowheader" className="grille-prev-zone">{nom}</span>
          {HEURES.map(h => {
            const p = parCle.get(id + '-' + h);
            if (!p) return <span role="cell" key={h} className="grille-prev-cellule vide">—</span>;
            const alerte = enAlerte.has(id + '-' + h);
            return (
              <span role="cell" key={h} className={'grille-prev-cellule' + (alerte ? ' alerte' : '')}
                style={{ ['--intensite' as string]: (0.08 + 0.72 * p.commandesPrevues / max).toFixed(2) }}
                title={`${nom}, ${h} h : ${nombre(p.commandesPrevues)} commandes prévues (80 % de chances entre ${fourchette(p.commandesMin, p.commandesMax)})${alerte ? ' — renfort conseillé' : ''}`}>
                {nombre(p.commandesPrevues)}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default function Previsions() {
  const alertes = useDonnees(api.alertesCouverture);
  const previsions = useDonnees(api.previsions);
  const prospects = useDonnees(api.prospects);
  const [ficheId, setFicheId] = useState<number | null>(null);
  const fermer = useCallback(() => setFicheId(null), []);
  const fiche = ficheId == null ? null : prospects.donnees?.find(p => p.id === ficheId) ?? null;
  const aContacter = (prospects.donnees ?? []).filter(p => p.statut === 'A_CONTACTER').length;
  const p0 = previsions.donnees?.[0];
  const totalJour = (previsions.donnees ?? []).reduce((n, p) => n + p.commandesPrevues, 0);
  const source = p0 == null ? '' : p0.source.startsWith('ia:') ? 'Modèle d’IA (' + p0.source.slice(3) + ')' : 'Moyenne des 8 dernières semaines (service d’IA indisponible)';

  return (
    <>
      <EnTete titre="Prévisions et prospection" sousTitre="Où la demande dépasse la capacité des coursiers, et quels commerces démarcher." />
      <div className="bande-vedette">
        <StatHero legende="Alertes de couverture" info="Créneaux d’une heure où la demande prévue dépasse ce que les coursiers disponibles de la zone peuvent livrer (3 commandes par heure et par coursier)." valeur={alertes.donnees ? <Chiffre valeur={alertes.donnees.length} /> : '—'} pastille="Aujourd’hui"
          note={<><b>{(alertes.donnees ?? []).reduce((n, a) => n + a.renfortRecommande, 0)}</b> coursier(s) de renfort conseillé(s)</>} />
        <StatTuile legende="Commandes prévues aujourd’hui" info="Somme des prévisions par zone et par heure (10 h à 22 h). Modèle d’IA s’il répond, sinon moyenne des 8 dernières semaines au même créneau." valeur={previsions.donnees ? <Chiffre valeur={totalJour} /> : '—'}
          note={p0 ? [p0.ferie ? 'jour férié' : null, p0.pluieMm >= 1 ? `pluie annoncée : ${nombre(p0.pluieMm)} mm` : 'pas de pluie annoncée'].filter(Boolean).join(' · ') : 'toutes zones, 10 h à 22 h'}
          ton={alertes.donnees?.length ? 'danger' : 'succes'} delta="Demande" />
        <StatTuile legende="Prospects à contacter" valeur={<Chiffre valeur={aContacter} />} note={`sur ${prospects.donnees?.length ?? '—'} prospects importés`} ton="accent" delta="Pipeline" />
      </div>
      <div className="carte">
        <h2>Demande prévue par zone et par heure</h2>
        <p className="discret">{source}{source && ' · '}Survolez une case pour voir la fourchette probable (8 chances sur 10). Cases encadrées : renfort conseillé.</p>
        <EtatTableau chargement={previsions.chargement} erreur={previsions.erreur} vide={!previsions.donnees?.length} messageVide="Aucune zone configurée." onReessayer={() => void previsions.recharger()} />
        {!!previsions.donnees?.length && <GrillePrevisions previsions={previsions.donnees} alertes={alertes.donnees ?? []} />}
      </div>
      <div className="carte">
        <h2>Créneaux sous-couverts</h2>
        <EtatTableau chargement={alertes.chargement} erreur={alertes.erreur} vide={!alertes.donnees?.length} messageVide="Aucun créneau en tension aujourd’hui." onReessayer={() => void alertes.recharger()} />
        {!!alertes.donnees?.length && (
          <div className="tableau">
            <table className="pv-table">
              <thead><tr><th>Créneau</th><th>Demande face à la capacité</th><th>Coursiers disponibles</th><th>Renfort conseillé</th></tr></thead>
              <tbody>
                {[...alertes.donnees].sort((a, b) => b.renfortRecommande - a.renfortRecommande || a.heure - b.heure).map(a => {
                  const echelle = Math.max(1, a.commandesMax, a.capaciteCommandes);
                  const pct = (v: number) => (100 * v / echelle).toFixed(1) + '%';
                  return (
                    <tr key={a.zoneId + '-' + a.heure}>
                      <td><div className="pv-creneau"><span className="pv-heure">{a.heure} h</span><b>{a.zone}</b></div></td>
                      <td>
                        <div className="pv-jauge" title={`${nombre(a.commandesPrevues)} commandes prévues, jusqu’à ${nombre(a.commandesMax)} (8 chances sur 10) ; capacité ${nombre(a.capaciteCommandes)}`}>
                          <span className="pv-jauge-max" style={{ width: pct(a.commandesMax) }} />
                          <span className="pv-jauge-prev" style={{ width: pct(a.commandesPrevues) }} />
                          <i className="pv-jauge-cap" style={{ left: pct(a.capaciteCommandes) }} />
                        </div>
                        <small className="pv-legende"><b>{nombre(a.commandesPrevues)}</b> prévues · jusqu’à {nombre(a.commandesMax)} · capacité {nombre(a.capaciteCommandes)}</small>
                      </td>
                      <td><span className={'pv-coursiers' + (a.coursiersDisponibles === 0 ? ' aucun' : '')}>{a.coursiersDisponibles}</span></td>
                      <td><span className="badge ton-danger">+{a.renfortRecommande} coursier{a.renfortRecommande > 1 ? 's' : ''}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="pv-note">
          <span><i className="pv-cle prev" />commandes prévues</span>
          <span><i className="pv-cle max" />haut de la fourchette (8 chances sur 10)</span>
          <span><i className="pv-cle cap" />capacité des coursiers disponibles</span>
        </div>
        <p className="discret">Le renfort couvre le haut de la fourchette : un coursier traite environ 3 commandes par heure.</p>
      </div>
      <div className="carte">
        <h2>Prospects classés par score</h2>
        <EtatTableau chargement={prospects.chargement} erreur={prospects.erreur} vide={!prospects.donnees?.length} messageVide="Aucun prospect importé." onReessayer={() => void prospects.recharger()} />
        {!!prospects.donnees?.length && (
          <div className="tableau">
            <table className="pv-table">
              <thead><tr><th>Rang</th><th>Commerce</th><th>Zone</th><th>Score</th><th>Statut</th></tr></thead>
              <tbody>
                {[...prospects.donnees].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 10).map((p, i) => {
                  const statut = statutProspect(p.statut);
                  return (
                    <tr key={p.id} className={'pv-cliquable' + (estNouveau(p) ? ' pv-ligne-nouvelle' : '')} onClick={() => setFicheId(p.id)}>
                      <td><RangProspect rang={i + 1} /></td>
                      <td><CommerceProspect nom={p.nom} cat={p.categorie} nouveau={estNouveau(p)} onOuvrir={() => setFicheId(p.id)} /></td>
                      <td>{p.zone ?? <span className="discret">—</span>}</td>
                      <td><ScoreProspect score={p.score} /></td>
                      <td><span className={'badge ton-' + statut.ton}>{statut.libelle}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!!prospects.donnees?.length && <p className="discret">Cliquez sur un commerce pour ouvrir sa fiche.</p>}
      </div>
      {fiche && <FicheProspect prospect={fiche} tous={prospects.donnees ?? []} onFermer={fermer} />}
    </>
  );
}
