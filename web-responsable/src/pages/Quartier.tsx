import { useCallback, useEffect, useState } from 'react';
import { CarteQuartier } from '../composants/CarteQuartier';
import { Chiffre, Pastille, StatHero, StatTuile } from '../composants/luxe';
import { Alerte, EnTete } from '../composants/ui';
import {
  quartierApi,
  type CommerceQuartier,
  type GroupeQuartierAdmin,
  type ReglagesQuartier,
  type StatsQuartier,
} from '../quartierApi';

// Sprint 9 : supervision des livraisons de quartier (CarteQuartier conservee strictement intacte)
export default function Quartier() {
  const [groupes, setGroupes] = useState<GroupeQuartierAdmin[]>([]);
  const [stats, setStats] = useState<StatsQuartier | null>(null);
  const [commerces, setCommerces] = useState<CommerceQuartier[]>([]);
  const [reglages, setReglages] = useState<ReglagesQuartier | null>(null);
  const [vue, setVue] = useState<'direct' | 'configuration'>('direct');
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  const charger = useCallback(async () => {
    try {
      const [g, s, c] = await Promise.all([
        quartierApi.groupes(),
        quartierApi.statistiques(),
        quartierApi.commerces(),
      ]);
      setGroupes(g);
      setStats(s);
      setCommerces(c);
      setErreur(null);
    } catch (e) {
      setErreur((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void charger();
    quartierApi.parametres().then(setReglages).catch(e => setErreur(e.message));
    const temps = setInterval(() => setMaintenant(Date.now()), 1000);
    const donnees = setInterval(() => void charger(), 5000);
    return () => {
      clearInterval(temps);
      clearInterval(donnees);
    };
  }, [charger]);

  const nbCommercesActifs = commerces.filter(c => c.groupesQuartierActifs).length;

  return (
    <>
      <EnTete
        titre="Livraison de quartier"
        sousTitre="Mutualisation des commandes entre voisins chez un même commerce — actualisation toutes les 5 s."
      >
        <button className="bouton secondaire" onClick={() => void charger()}>
          Actualiser
        </button>
      </EnTete>

      {erreur && <Alerte message={erreur} onFermer={() => setErreur(null)} />}
      {succes && <p className="succes" role="status" style={{ marginBottom: 16 }}>{succes}</p>}

      {stats && (
        <div className="bande-vedette">
          <StatHero
            legende="Groupes ouverts en direct"
            valeur={<Chiffre valeur={stats.ouverts} />}
            pastille="Quartier"
            note={<><b>{stats.fermes}</b> groupe{stats.fermes > 1 ? 's' : ''} clôturé{stats.fermes > 1 ? 's' : ''} · {stats.annules} annulé{stats.annules > 1 ? 's' : ''}</>}
          />
          <StatTuile
            legende="Taux de remplissage"
            valeur={stats.tauxRemplissage.toFixed(1).replace('.', ',')}
            unite="%"
            note="jusqu’à 3 voisins par tournée"
            delta={`${nbCommercesActifs}/${commerces.length} commerces`}
            ton="violet"
          />
          <StatTuile
            legende="Trajets économisés"
            valeur={stats.kmEconomises.toFixed(1).replace('.', ',')}
            unite="km"
            note={`${stats.dtEconomises.toFixed(3).replace('.', ',')} DT d’économie logistique`}
            delta="Impact flotte"
            ton="succes"
          />
        </div>
      )}

      <div className="segments-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={vue === 'direct'}
          className={`segment-btn ${vue === 'direct' ? 'actif' : ''}`}
          onClick={() => setVue('direct')}
        >
          Supervision & Carte <span>{groupes.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vue === 'configuration'}
          className={`segment-btn ${vue === 'configuration' ? 'actif' : ''}`}
          onClick={() => setVue('configuration')}
        >
          Commerces & Paramètres <span>{nbCommercesActifs}</span>
        </button>
      </div>

      {vue === 'direct' && (
        <>
          {/* Carte Quartier existante conservee 100 % intacte */}
          <div className="carte">
            <CarteQuartier groupes={groupes} />
            <p className="discret" style={{ marginTop: 10, fontSize: 12.5 }}>
              Le rayon affiché prend pour origine la première commande du groupe ; cette vue géographique reste confidentielle aux responsables.
            </p>
          </div>

          <h2 className="section">Groupes de voisins</h2>
          <div className="carte" style={{ overflowX: 'auto' }}>
            {!groupes.length ? (
              <div className="vide">
                <p>Aucun groupe de quartier actif pour le moment.</p>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Groupe</th>
                    <th>Commerce</th>
                    <th>Statut</th>
                    <th>Participants</th>
                    <th className="nombre">Fenêtre restante</th>
                    <th>Lot dispatch</th>
                    <th className="nombre">Gain logistique</th>
                  </tr>
                </thead>
                <tbody>
                  {groupes.map(g => {
                    const secondes = Math.max(0, Math.ceil((Date.parse(g.expiration) - maintenant) / 1000));
                    const ouvert = g.statut === 'OUVERT';
                    return (
                      <tr key={g.id}>
                        <td className="mono"><strong>#{g.id}</strong></td>
                        <td><strong>{g.commerce}</strong></td>
                        <td>
                          <Pastille ton={ouvert ? 'violet' : g.statut === 'FERME' ? 'succes' : 'neutre'} pulse={ouvert}>
                            {ouvert ? 'Ouvert aux voisins' : g.statut === 'FERME' ? 'Validé' : g.statut}
                          </Pastille>
                        </td>
                        <td>
                          <div className="charge-livreur">
                            <div className="charge-piste">
                              <span style={{ width: `${(g.nbMembres / 3) * 100}%`, background: 'var(--violet)' }} />
                            </div>
                            <span>{g.nbMembres}/3</span>
                          </div>
                        </td>
                        <td className="nombre mono">
                          {ouvert ? `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}` : 'Clôturé'}
                        </td>
                        <td className="mono">{g.lotId ? `#${g.lotId}` : '—'}</td>
                        <td className="nombre mono">
                          {g.gainKm.toFixed(2).replace('.', ',')} km · <strong>{g.gainDt.toFixed(3).replace('.', ',')} DT</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {vue === 'configuration' && (
        <>
          <div className="carte">
            <h2>Activation par commerce partenaire</h2>
            <p className="discret" style={{ marginBottom: 14 }}>
              Cochez les commerces éligibles aux commandes groupées de quartier dans l’application client.
            </p>
            <div className="grille-commerces-quartier">
              {commerces.map(c => (
                <label key={c.id} className="tuile-commerce-quartier" data-actif={c.groupesQuartierActifs}>
                  <span>{c.nomCommerce}</span>
                  <input
                    type="checkbox"
                    checked={c.groupesQuartierActifs}
                    disabled={envoi}
                    onChange={e => {
                      setEnvoi(true);
                      setSucces('');
                      quartierApi
                        .activer(c.id, e.target.checked)
                        .then(() => charger())
                        .catch(err => setErreur(err.message))
                        .finally(() => setEnvoi(false));
                    }}
                  />
                </label>
              ))}
            </div>
          </div>

          {reglages && (
            <form
              className="carte formulaire"
              onSubmit={e => {
                e.preventDefault();
                setEnvoi(true);
                setSucces('');
                quartierApi
                  .modifier(reglages)
                  .then(r => {
                    setReglages(r);
                    setSucces('Paramètres des prochains groupes enregistrés.');
                  })
                  .catch(err => setErreur(err.message))
                  .finally(() => setEnvoi(false));
              }}
            >
              <h2>Règles des prochains groupes</h2>
              <div className="grille-2">
                {([
                  ['rayonMetres', 'Rayon de voisinage (m)', 10, 2000, 1],
                  ['fenetreSecondes', 'Fenêtre d’ouverture (s)', 1, 900, 1],
                  ['preparationMinutes', 'Préparation estimée (min)', 0, 120, 1],
                  ['promesseMinutes', 'Promesse client initiale (min)', 1, 240, 1],
                  ['reductionDeux', 'Remise frais à 2 voisins (0 à 1)', 0, 1, 0.01],
                  ['reductionTrois', 'Remise frais à 3 voisins (0 à 1)', 0, 1, 0.01],
                  ['coutKm', 'Valorisation kilométrique (DT/km)', 0, 100, 0.001],
                ] as const).map(([cle, libelle, min, max, step]) => (
                  <label className="champ" key={cle}>
                    <span>{libelle}</span>
                    <input
                      type="number"
                      required
                      min={min}
                      max={max}
                      step={step}
                      value={reglages[cle]}
                      onChange={e => setReglages({ ...reglages, [cle]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              <div className="pied-modale">
                <button className="bouton succes" disabled={envoi}>
                  {envoi ? 'Enregistrement…' : 'Enregistrer les paramètres'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </>
  );
}
