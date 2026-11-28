import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { Chiffre, Pastille, StatHero, StatTuile } from '../composants/luxe';
import { Alerte, Badge, Champ, EnTete, EtatTableau, Modale, useDonnees } from '../composants/ui';
import { formatDate, formatDistance, STATUTS } from '../format';
import type { CommandeAttente, Livreur, LotSupervision, StatutOffre } from '../types';

const CarteLots = lazy(() => import('../composants/CarteLots'));

const ACTUALISATION_MS = 10_000;
const MOTIF_MIN = 5;
const OFFRES: Record<StatutOffre, { libelle: string; couleur: string; fond: string }> = {
  EN_ATTENTE: { libelle: 'En attente', couleur: '#B45309', fond: '#FEF3C7' },
  ACCEPTEE: { libelle: 'Acceptée', couleur: '#15803D', fond: '#DCFCE7' },
  REFUSEE: { libelle: 'Refusée', couleur: '#B91C1C', fond: '#FEE2E2' },
  EXPIREE: { libelle: 'Expirée', couleur: '#4B5563', fond: '#F3F4F6' },
  ANNULEE: { libelle: 'Retirée', couleur: '#4B5563', fond: '#F3F4F6' },
};

type SectionDispatch = 'TOUT' | 'ATTENTE' | 'LOTS' | 'FLOTTE';

function secondesRestantes(expireLe: string, maintenant: number) {
  return Math.max(0, Math.round((new Date(expireLe).getTime() - maintenant) / 1000));
}

// US-407 : supervision du dispatch par lots en temps reel et affectation forcee (CarteLots conservee intacte)
export default function Dispatch() {
  const { donnees, erreur, chargement, recharger } = useDonnees(api.supervision);
  const [forcer, setForcer] = useState<CommandeAttente | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [cycle, setCycle] = useState(false);
  const [carteVisible, setCarteVisible] = useState(false);
  const [section, setSection] = useState<SectionDispatch>('TOUT');
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    const minuterie = window.setInterval(() => { void recharger(); }, ACTUALISATION_MS);
    const horloge = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => { window.clearInterval(minuterie); window.clearInterval(horloge); };
  }, [recharger]);

  async function lancerCycle() {
    setCycle(true);
    try {
      const r = await api.cycleDispatch();
      setMessage(`${r.offresExpirees} offre(s) expirée(s), ${r.offresProposees} nouvelle(s) offre(s) proposée(s).`);
      await recharger();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Cycle impossible.');
    } finally {
      setCycle(false);
    }
  }

  const alertes = donnees?.enAttente.filter((c) => c.alerte).length ?? 0;
  const nbAttente = donnees?.enAttente.length ?? 0;
  const nbLots = donnees?.lots.length ?? 0;
  const nbLivreurs = donnees?.livreurs.length ?? 0;

  return (
    <>
      <EnTete
        titre="Dispatch"
        sousTitre={
          donnees
            ? `${donnees.parLots ? 'Lots groupés (2 à 3 collectes)' : 'Affectation unitaire'} · ${donnees.ia ? 'Moteur IA actif' : 'Moteur par règles'} · expiration offre ${donnees.delaiOffreSecondes} s`
            : 'Supervision des commandes prêtes, des tournées groupées et de la flotte disponible'
        }
      >
        <button className="bouton secondaire" aria-pressed={carteVisible} onClick={() => setCarteVisible(!carteVisible)}>
          {carteVisible ? 'Masquer la carte des lots' : 'Voir la carte des lots'}
        </button>
        <button className="bouton secondaire" onClick={() => void recharger()} disabled={chargement}>
          Actualiser
        </button>
        <button className="bouton plein" onClick={() => void lancerCycle()} disabled={cycle}>
          {cycle ? 'Cycle en cours…' : 'Relancer le dispatch'}
        </button>
      </EnTete>

      {donnees && (
        <div className="bande-vedette">
          <StatHero
            legende="Commandes sans livreur"
            valeur={<Chiffre valeur={nbAttente} />}
            pastille={donnees.ia ? 'IA active' : 'Règles'}
            note={alertes ? <><b>{alertes}</b> en attente critique (&gt; {donnees.delaiRechercheMaxMinutes} min)</> : 'Aucune attente anormale'}
          />
          <StatTuile
            legende="Lots en cours"
            valeur={<Chiffre valeur={nbLots} />}
            note="collectes regroupées en tournée"
            delta={donnees.parLots ? 'Par lots' : 'Unitaire'}
            ton="accent"
          />
          <StatTuile
            legende="Livreurs disponibles"
            valeur={<Chiffre valeur={nbLivreurs} />}
            note="géolocalisés et prêts à recevoir"
            delta={`${donnees.livreurs.filter(l => l.offreEnCours).length} offre(s) active(s)`}
            ton="succes"
          />
        </div>
      )}

      {message && <Alerte message={message} onFermer={() => setMessage(null)} />}
      {alertes > 0 && (
        <Alerte message={`${alertes} commande(s) dépassent le seuil de ${donnees?.delaiRechercheMaxMinutes} min sans livreur : assignez un coursier manuellement ci-dessous.`} />
      )}

      {carteVisible && (
        <Suspense fallback={<div className="etat" role="status">Chargement de la carte des lots…</div>}>
          <CarteLots lots={donnees?.lots ?? []} erreur={erreur} chargement={chargement && !donnees} />
        </Suspense>
      )}

      {/* Barre de segments pour eviter le defilement infini en plein pic */}
      <div className="segments-bar" role="tablist" aria-label="Sections du dispatch">
        <button type="button" role="tab" aria-selected={section === 'TOUT'} className={`segment-btn ${section === 'TOUT' ? 'actif' : ''}`} onClick={() => setSection('TOUT')}>
          Vue complète
        </button>
        <button type="button" role="tab" aria-selected={section === 'ATTENTE'} className={`segment-btn ${section === 'ATTENTE' ? 'actif' : ''}`} onClick={() => setSection('ATTENTE')}>
          À assigner <span>{nbAttente}</span>
        </button>
        <button type="button" role="tab" aria-selected={section === 'LOTS'} className={`segment-btn ${section === 'LOTS' ? 'actif' : ''}`} onClick={() => setSection('LOTS')}>
          Lots & Tournées <span>{nbLots}</span>
        </button>
        <button type="button" role="tab" aria-selected={section === 'FLOTTE'} className={`segment-btn ${section === 'FLOTTE' ? 'actif' : ''}`} onClick={() => setSection('FLOTTE')}>
          Flotte disponible <span>{nbLivreurs}</span>
        </button>
      </div>

      {(section === 'TOUT' || section === 'ATTENTE') && (
        <>
          <h2 className="section">Commandes prêtes sans livreur</h2>
          <div className="carte">
            <EtatTableau
              chargement={chargement && !donnees}
              erreur={erreur}
              vide={!donnees?.enAttente.length}
              messageVide="Toutes les commandes prêtes sont déjà prises en charge."
              onReessayer={() => void recharger()}
            />
            {!!donnees?.enAttente.length && (
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Commerce</th>
                    <th>Zone</th>
                    <th className="nombre">Attente</th>
                    <th>Proposition en cours</th>
                    <th className="actions-ligne">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {donnees.enAttente.map((c) => (
                    <tr key={c.id} className={c.alerte ? 'ligne-recommandee' : ''}>
                      <td className="mono"><strong>{c.codeSuivi}</strong></td>
                      <td>{c.nomCommerce ?? '—'}</td>
                      <td>{c.zoneNom ?? '—'}</td>
                      <td className="nombre">
                        {c.alerte ? (
                          <Pastille ton="danger" pulse>{c.minutesAttente} min</Pastille>
                        ) : (
                          <span className="mono">{c.minutesAttente} min</span>
                        )}
                      </td>
                      <td>
                        {c.offre ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <strong>{c.offre.livreurPrenom}</strong>
                            {c.offre.horsZone && <Pastille ton="accent">Renfort</Pastille>}
                            <span className="mono discret">{secondesRestantes(c.offre.expireLe, maintenant)} s</span>
                          </span>
                        ) : (
                          <span className="discret">{c.lotId ? `Lot n°${c.lotId} en recherche` : 'Aucun livreur libre dans la zone'}</span>
                        )}
                      </td>
                      <td className="actions-ligne">
                        <button className="bouton secondaire compact" onClick={() => setForcer(c)}>
                          Forcer l’assignation
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {(section === 'TOUT' || section === 'LOTS') && (
        <>
          <h2 className="section">Lots et tournées</h2>
          <div className="carte">
            {donnees && !donnees.lots.length && <div className="etat"><p>Aucun lot en cours actuellement.</p></div>}
            {!!donnees?.lots.length && (
              <table>
                <thead>
                  <tr>
                    <th>Lot</th>
                    <th>Commandes regroupées</th>
                    <th>Livreur</th>
                    <th className="nombre">Trajet estimé</th>
                    <th>Historique d’offres</th>
                  </tr>
                </thead>
                <tbody>{donnees.lots.map((l) => <LigneLot key={l.id} lot={l} />)}</tbody>
              </table>
            )}
          </div>
        </>
      )}

      {(section === 'TOUT' || section === 'FLOTTE') && (
        <>
          <h2 className="section">Livreurs disponibles</h2>
          <div className="carte">
            {donnees && !donnees.livreurs.length && <div className="etat"><p>Aucun livreur disponible en ce moment.</p></div>}
            {!!donnees?.livreurs.length && (
              <table>
                <thead>
                  <tr>
                    <th>Livreur</th>
                    <th>Charge active</th>
                    <th>Statut d’offre</th>
                    <th>Dernier signal GPS</th>
                  </tr>
                </thead>
                <tbody>
                  {donnees.livreurs.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.prenom} {l.nom}</strong></td>
                      <td>
                        <div className="charge-livreur">
                          <div className="charge-piste" data-pleine={l.missions >= 3}>
                            <span style={{ width: `${Math.min(100, (l.missions / 3) * 100)}%` }} />
                          </div>
                          <span>{l.missions}/3</span>
                        </div>
                      </td>
                      <td>
                        {l.offreEnCours ? (
                          <Pastille ton="accent" pulse>Offre proposée</Pastille>
                        ) : (
                          <Pastille ton="succes">Prêt</Pastille>
                        )}
                      </td>
                      <td className="discret">{l.dernierePositionLe ? formatDate(l.dernierePositionLe) : 'Inconnue'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {forcer && (
        <FormulaireForcer
          commande={forcer}
          onFermer={() => setForcer(null)}
          onFait={(texte) => { setForcer(null); setMessage(texte); void recharger(); }}
        />
      )}
    </>
  );
}

function LigneLot({ lot }: { lot: LotSupervision }) {
  const estQuartier = lot.source === 'QUARTIER';
  return (
    <tr>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong>Lot #{lot.id}</strong>
          <Badge
            texte={lot.statut === 'ACCEPTE' ? 'Accepté' : 'Proposé'}
            couleur={lot.statut === 'ACCEPTE' ? '#15803D' : '#B45309'}
            fond={lot.statut === 'ACCEPTE' ? '#DCFCE7' : '#FEF3C7'}
          />
          {estQuartier && <Pastille ton="violet">Quartier</Pastille>}
        </div>
        <div className="discret" style={{ fontSize: 12, marginTop: 3 }}>
          {lot.source === 'FORCE' ? 'Assignation forcée' : lot.source === 'IA' ? 'Optimisé par IA' : estQuartier ? 'Groupe voisins' : 'Règles métier'}
        </div>
      </td>
      <td>
        <div style={{ display: 'grid', gap: 4 }}>
          {lot.commandes.map((c) => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="mono">{c.codeSuivi}</span>
              <Badge texte={STATUTS[c.statut].libelle} {...STATUTS[c.statut]} />
            </div>
          ))}
        </div>
      </td>
      <td>{lot.livreurPrenom ? <strong>{lot.livreurPrenom}</strong> : <span className="discret">En attente</span>}</td>
      <td className="nombre sans-retour mono">{formatDistance(lot.distanceKm)} · {lot.dureeMinutes} min</td>
      <td>
        {lot.offres.length ? (
          <div style={{ display: 'grid', gap: 4 }}>
            {lot.offres.map((o) => (
              <div key={o.id} title={o.motifRefus ?? undefined}>
                {o.livreurPrenom}{o.horsZone ? ' (hors zone)' : ''} <Badge texte={OFFRES[o.statut].libelle} {...OFFRES[o.statut]} />
              </div>
            ))}
          </div>
        ) : (
          <span className="discret">—</span>
        )}
      </td>
    </tr>
  );
}

function FormulaireForcer({ commande, onFermer, onFait }: {
  commande: CommandeAttente;
  onFermer: () => void;
  onFait: (message: string) => void;
}) {
  const [livreurs, setLivreurs] = useState<Livreur[] | null>(null);
  const [livreurId, setLivreurId] = useState('');
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(async () => {
    try {
      setLivreurs((await api.livreurs()).filter((l) => l.actif));
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Livreurs indisponibles.');
    }
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    if (!livreurId) { setErreur('Choisissez le livreur.'); return; }
    if (motif.trim().length < MOTIF_MIN) { setErreur(`Indiquez le motif (${MOTIF_MIN} caractères minimum).`); return; }
    setEnvoi(true);
    setErreur(null);
    try {
      await api.forcerAffectation(commande.id, Number(livreurId), motif.trim());
      const choisi = livreurs?.find((l) => String(l.id) === livreurId);
      onFait(`${commande.codeSuivi} affectée à ${choisi ? choisi.prenom + ' ' + choisi.nom : 'ce livreur'}.`);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Affectation impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Modale titre={`Forcer l’assignation · ${commande.codeSuivi}`} onFermer={onFermer}>
      <form className="formulaire" onSubmit={(e) => void envoyer(e)}>
        <p className="discret">
          L’offre en cours est retirée. Le livreur reçoit immédiatement la mission dans son application ; cette intervention est tracée au journal d’audit.
        </p>
        {erreur && <Alerte message={erreur} />}
        <Champ libelle="Livreur à mobiliser">
          <select value={livreurId} onChange={(e) => setLivreurId(e.target.value)} disabled={!livreurs}>
            <option value="">{livreurs ? 'Sélectionner un livreur actif' : 'Chargement…'}</option>
            {livreurs?.map((l) => (
              <option key={l.id} value={l.id}>
                {l.prenom} {l.nom}{l.zonePrincipale ? ` · ${l.zonePrincipale}` : ''}
              </option>
            ))}
          </select>
        </Champ>
        <Champ libelle="Motif opérationnel" aide="Visible dans l’historique de la commande et dans l’audit.">
          <textarea value={motif} maxLength={300} rows={3} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. attente prolongée sur zone saturée" />
        </Champ>
        <div className="pied-modale">
          <button type="button" className="bouton secondaire" onClick={onFermer}>Annuler</button>
          <button className="bouton succes" disabled={envoi}>{envoi ? 'Affectation…' : 'Confirmer l’assignation'}</button>
        </div>
      </form>
    </Modale>
  );
}
