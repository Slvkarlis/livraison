import { formatPeriode } from '../format';
import { api } from '../api';
import { biApi } from '../biApi';
import { FiltresBi, Indicateur, NavigationBi } from '../composants/BiCommun';
import { Panneau, Pastille } from '../composants/luxe';
import { EnTete, EtatTableau, useDonnees } from '../composants/ui';
import { useBi } from '../composants/useBi';
import { valeurBi } from '../../../mobile/packages/shared/src/bi';

export default function BiCoursiers() {
  const b = useBi(biApi.coursiers);
  const d = b.donnees;
  const { donnees: zones } = useDonnees(api.zones);

  const totalMissions = d?.coursiers.reduce((s, c) => s + c.missions, 0) ?? 0;
  const totalNonDeposees = d?.coursiers.reduce((s, c) => s + c.missionsNonDeposees, 0) ?? 0;
  const totalEcarts = d?.coursiers.reduce((s, c) => s + c.ecartsDepot, 0) ?? 0;

  return (
    <div className="bi-page">
      <EnTete titre="BI Coursiers" sousTitre="Ponctualité de livraison, cadence terrain et rigueur des dépôts d’espèces." />

      <NavigationBi />

      <FiltresBi
        debut={b.debut}
        fin={b.fin}
        onDebut={b.setDebut}
        onFin={b.setFin}
        chargement={b.chargement}
        onValider={b.appliquer}
      >
        <label className="bi-champ-inline">
          <span>Zone</span>
          <select value={b.zone} onChange={e => b.setZone(e.target.value)}>
            <option value="">Toutes les zones</option>
            {zones?.map(z => <option key={z.id} value={z.id}>{z.nom}</option>)}
          </select>
        </label>
      </FiltresBi>

      <EtatTableau
        chargement={b.chargement}
        erreur={b.erreur}
        vide={!d?.coursiers.length}
        messageVide="Aucune mission livrée comptabilisée sur cette période."
        onReessayer={() => void b.recharger()}
      />

      {d && !b.chargement && !b.erreur && d.coursiers.length > 0 && (
        <>
          <div className="bi-grille-4" role="status">
            <Indicateur
              vedette
              titre="Missions livrées"
              valeur={totalMissions}
              legende={`Réalisées par ${d.coursiers.length} coursier(s) actif(s)`}
            />
            <Indicateur
              titre="Zones couvertes"
              valeur={d.zones.length}
              ton="accent"
              legende={formatPeriode(d.periode.debut, d.periode.fin).replace(/^d/, 'D')}
            />
            <Indicateur
              titre="Missions non déposées" info="Missions livrées en espèces dont le cash n’a pas encore été déposé en caisse."
              valeur={totalNonDeposees}
              ton={totalNonDeposees > 0 ? 'accent' : 'succes'}
              legende="Livraisons espèces en attente de remise en caisse"
            />
            <Indicateur
              titre="Écarts de dépôt" info="Dépôts de la période où le cash reçu diffère du cash attendu."
              valeur={totalEcarts}
              ton={totalEcarts > 0 ? 'danger' : 'succes'}
              legende="Dépôts enregistrés avec écart sur la période"
            />
          </div>

          <Panneau titre="Performance individuelle des coursiers">
            <div className="tableau">
              <table>
                <thead>
                  <tr>
                    <th>Coursier</th>
                    <th className="nombre">Missions</th>
                    <th>Rythme (min/km)</th>
                    <th>Respect ETA</th>
                    <th>Délai moyen de dépôt</th>
                    <th className="nombre">Non déposées</th>
                    <th className="nombre">Écarts</th>
                    <th>Note moyenne</th>
                  </tr>
                </thead>
                <tbody>
                  {d.coursiers.map(c => (
                    <tr key={c.id}>
                      <td><strong>Coursier #{c.id}</strong></td>
                      <td className="nombre mono"><strong>{c.missions}</strong></td>
                      <td className="mono">{valeurBi(c.minutesParKm)} <small className="discret">({c.trajetsMesures})</small></td>
                      <td>
                        <Pastille ton={(c.respectEtaPourcent ?? 100) >= 85 ? 'succes' : 'accent'}>
                          {valeurBi(c.respectEtaPourcent, ' %')} ({c.etaRespectes}/{c.etaMesurables})
                        </Pastille>
                      </td>
                      <td className="mono">{valeurBi(c.delaiDepotHeures, ' h')}</td>
                      <td className="nombre mono">{c.missionsNonDeposees}</td>
                      <td className="nombre mono">
                        {c.ecartsDepot > 0 ? <Pastille ton="danger">{c.ecartsDepot}</Pastille> : '0'}
                      </td>
                      <td>
                        {c.noteMoyenne != null ? (
                          <span><strong>{valeurBi(c.noteMoyenne, ' / 5')}</strong> <small className="discret">({c.nombreNotes})</small></span>
                        ) : (
                          <span className="discret">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panneau>

          <div style={{ marginTop: 18 }}>
            <Panneau titre="Productivité par zone géographique" className="carte">
            <div className="tableau">
              <table>
                <thead>
                  <tr>
                    <th>Zone</th>
                    <th className="nombre">Livraisons</th>
                    <th className="nombre">Coursiers actifs</th>
                    <th className="nombre">Distance estimée</th>
                    <th className="nombre">Livraisons / jour</th>
                    <th className="nombre">Missions / coursier</th>
                  </tr>
                </thead>
                <tbody>
                  {d.zones.map(z => (
                    <tr key={z.id ?? 'sans-zone'}>
                      <td><strong>{z.nom}</strong></td>
                      <td className="nombre mono">{z.livraisons}</td>
                      <td className="nombre mono">{z.coursiers}</td>
                      <td className="nombre mono">{valeurBi(z.distanceEstimeeKm, ' km')}</td>
                      <td className="nombre mono">{valeurBi(z.livraisonsParJour)}</td>
                      <td className="nombre mono"><strong>{valeurBi(z.missionsParCoursier)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panneau>
          </div>
        </>
      )}
    </div>
  );
}
