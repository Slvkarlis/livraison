import { formatPeriode } from '../format';
import { useCallback, useState } from 'react';
import { api } from '../api';
import { biApi } from '../biApi';
import { FiltresBi, Indicateur, NavigationBi } from '../composants/BiCommun';
import CarteDensite from '../composants/CarteDensite';
import CockpitAlertes from '../composants/CockpitAlertes';
import { Panneau, Pastille } from '../composants/luxe';
import { EnTete, EtatTableau, useDonnees } from '../composants/ui';
import { filtreBi, periodeParDefaut, valeurBi } from '../../../mobile/packages/shared/src/bi';
import { STATUTS } from '../../../mobile/packages/shared/src/format';

export default function BiOperations() {
  const initial = periodeParDefaut();
  const [debut, setDebut] = useState(initial.debut);
  const [fin, setFin] = useState(initial.fin);
  const [zone, setZone] = useState('');
  const [query, setQuery] = useState(filtreBi(initial.debut, initial.fin));
  const { donnees: zones } = useDonnees(api.zones);
  const charger = useCallback(() => biApi.operations(query), [query]);
  const { donnees: d, erreur, chargement, recharger } = useDonnees(charger);

  const statutsActifs = d?.statuts.filter(s => s.commandes > 0) ?? [];
  const totalCommandes = statutsActifs.reduce((n, s) => n + s.commandes, 0);

  return (
    <div className="bi-page">
      <EnTete titre="BI Opérations" sousTitre="Volumes par statut, densité géographique et taux de couverture des zones." />

      <NavigationBi />
      <CockpitAlertes />

      <FiltresBi
        debut={debut}
        fin={fin}
        onDebut={setDebut}
        onFin={setFin}
        chargement={chargement}
        onValider={() => {
          const q = filtreBi(debut, fin, zone);
          if (q === query) void recharger();
          else setQuery(q);
        }}
      >
        <label className="bi-champ-inline">
          <span>Zone</span>
          <select value={zone} onChange={e => setZone(e.target.value)}>
            <option value="">Toutes les zones</option>
            {zones?.map(z => <option key={z.id} value={z.id}>{z.nom}</option>)}
          </select>
        </label>
      </FiltresBi>

      <EtatTableau
        chargement={chargement}
        erreur={erreur}
        vide={!!d && d.statuts.every(s => s.commandes === 0)}
        messageVide="Aucune commande enregistrée sur cette période. Élargissez les dates ou changez de zone."
        onReessayer={() => void recharger()}
      />

      {d && !erreur && !chargement && statutsActifs.length > 0 && (
        <>
          <div className="bi-grille-4" role="status">
            <Indicateur
              vedette
              titre="Commandes sur la période"
              valeur={totalCommandes}
              legende={formatPeriode(d.periode.debut, d.periode.fin).replace(/^d/, 'D')}
            />
            {statutsActifs.slice(0, 3).map(s => (
              <Indicateur
                key={s.statut}
                titre={STATUTS[s.statut as keyof typeof STATUTS]?.libelle ?? s.statut}
                valeur={s.commandes}
                ton={s.statut === 'LIVREE' ? 'succes' : s.statut === 'ECHEC' ? 'danger' : 'accent'}
                legende={`${Math.round((s.commandes / Math.max(1, totalCommandes)) * 100)} % du volume de la période`}
              />
            ))}
          </div>

          {/* CarteDensite existante conservee 100 % intacte */}
          <CarteDensite zones={d.zones} />

          <Panneau
            titre="Couverture en direct par zone"
            action={<Pastille ton="succes">Temps réel</Pastille>}
            className="carte"
          >
            {!d.zones.length ? (
              <p className="discret">Aucune zone dans ce filtre.</p>
            ) : (
              <div className="tableau">
                <table>
                  <thead>
                    <tr>
                      <th>Zone</th>
                      <th className="nombre">Volume période</th>
                      <th className="nombre">Livrées</th>
                      <th className="nombre">Actives maintenant</th>
                      <th className="nombre">Coursiers prêts</th>
                      <th>Taux de couverture</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.zones.map(z => (
                      <tr key={z.id}>
                        <td><strong>{z.nom}</strong></td>
                        <td className="nombre mono">{z.commandes}</td>
                        <td className="nombre mono">{z.livrees}</td>
                        <td className="nombre mono">{z.commandesActives}</td>
                        <td className="nombre mono">{z.coursiersDisponibles}</td>
                        <td>
                          {z.couverturePourcent == null ? (
                            <span className="discret">Sans commande active</span>
                          ) : (
                            <Pastille ton={z.couverturePourcent >= 100 ? 'succes' : z.couverturePourcent >= 50 ? 'accent' : 'danger'}>
                              {valeurBi(z.couverturePourcent, ' %')}
                            </Pastille>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panneau>

          <div className="bi-duo" style={{ marginTop: 18 }}>
            <Indicateur
              titre="Distance économisée (lots)" info="Kilomètres évités en regroupant des commandes dans un même trajet, comparés à une course par commande."
              valeur={d.gainDistanceKm}
              unite=" km"
              ton="violet"
              legende={d.indisponibiliteGains || 'Gain généré par le regroupement des commandes.'}
            />
            <Indicateur
              titre="Temps économisé (lots)" info="Minutes de trajet évitées grâce aux lots, comparées à une course par commande."
              valeur={d.gainTempsMinutes}
              unite=" min"
              ton="violet"
              legende={d.indisponibiliteGains || 'Réduction cumulée des temps de parcours.'}
            />
          </div>
        </>
      )}
    </div>
  );
}
