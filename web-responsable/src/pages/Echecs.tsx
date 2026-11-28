import { useMemo, useState } from 'react';
import { api, type EchecVue } from '../api';
import { Chiffre, Pastille, Puce, StatHero, StatTuile } from '../composants/luxe';
import { Alerte, EnTete, EtatTableau, Modale, useDonnees } from '../composants/ui';

const DECISIONS = [
  { valeur: 'RELIVRAISON', libelle: 'Programmer une relivraison' },
  { valeur: 'RETOUR_PARTENAIRE', libelle: 'Retourner au commerce partenaire' },
  { valeur: 'PERTE', libelle: 'Déclarer en perte opérationnelle' },
];

const LIBELLES_DECISION: Record<string, string> = {
  RELIVRAISON: 'Relivraison',
  RETOUR_PARTENAIRE: 'Retour commerce',
  PERTE: 'Perte déclarée',
};

function formaterCode(code: string): string {
  return code.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
}

export default function Echecs() {
  const { donnees, erreur, chargement, recharger } = useDonnees(api.echecs);
  const [filtre, setFiltre] = useState<'A_DECIDER' | 'TRAITES' | 'TOUS'>('TOUS');
  const [cible, setCible] = useState<EchecVue | null>(null);
  const [decision, setDecision] = useState('RELIVRAISON');
  const [commentaire, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);

  const liste = useMemo(() => donnees ?? [], [donnees]);
  const aTraiter = liste.filter(e => !e.decision).length;
  const traites = liste.length - aTraiter;

  const visibles = useMemo(() => {
    if (filtre === 'A_DECIDER') return liste.filter(e => !e.decision);
    if (filtre === 'TRAITES') return liste.filter(e => !!e.decision);
    return [...liste].sort((a, b) => Number(!!a.decision) - Number(!!b.decision));
  }, [liste, filtre]);

  async function decider() {
    if (!cible) return;
    setEnvoi(true);
    setEchec(null);
    try {
      await api.decisionEchec(cible.id, decision, commentaire);
      setCible(null);
      setCommentaire('');
      await recharger();
    } catch (e) {
      setEchec((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <>
      <EnTete
        titre="Échecs de livraison"
        sousTitre={`${aTraiter} incident${aTraiter > 1 ? 's' : ''} en attente d’arbitrage par le responsable`}
      >
        <button className="bouton secondaire" disabled={chargement} onClick={() => void recharger()}>
          Actualiser
        </button>
      </EnTete>

      {donnees && (
        <div className="bande-vedette">
          <StatHero
            legende="Échecs à décider"
            valeur={<Chiffre valeur={aTraiter} />}
            pastille="Arbitrage"
            note={<><b>{liste.length}</b> signalement{liste.length > 1 ? 's' : ''} enregistré{liste.length > 1 ? 's' : ''} au total</>}
          />
          <StatTuile
            legende="Arbitrés"
            valeur={<Chiffre valeur={traites} />}
            note="avec écritures automatiques au ledger"
            delta="Traçables"
            ton="succes"
          />
          <StatTuile
            legende="Motif principal"
            valeur={motifFrequent(liste.map(e => e.motif))}
            note="sur l’ensemble des signalements"
            ton={aTraiter > 0 ? 'danger' : 'accent'}
            delta="Tendance"
          />
        </div>
      )}

      <div className="filtres">
        <Puce libelle="Tous (priorité aux urgences)" active={filtre === 'TOUS'} onClick={() => setFiltre('TOUS')} compte={liste.length} />
        <Puce libelle="À arbitrer" active={filtre === 'A_DECIDER'} onClick={() => setFiltre('A_DECIDER')} compte={aTraiter} />
        <Puce libelle="Traités" active={filtre === 'TRAITES'} onClick={() => setFiltre('TRAITES')} compte={traites} />
      </div>

      <div className="carte">
        <EtatTableau
          chargement={chargement}
          erreur={erreur}
          vide={!visibles.length}
          messageVide={liste.length ? 'Aucun incident dans cette vue.' : 'Aucun échec déclaré.'}
          onReessayer={() => void recharger()}
        />
        {!!visibles.length && (
          <table>
            <thead>
              <tr>
                <th>Commande</th>
                <th>Commerce</th>
                <th>Zone</th>
                <th>Motif déclaré par le coursier</th>
                <th>Statut</th>
                <th className="actions-ligne">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map(e => (
                <tr key={e.id}>
                  <td className="mono"><strong>{e.codeSuivi}</strong></td>
                  <td>{e.nomCommerce}</td>
                  <td>{e.nomZone}</td>
                  <td>
                    <strong>{formaterCode(e.motif)}</strong>
                    {e.commentaire ? <div className="discret" style={{ fontSize: 12.5 }}>{e.commentaire}</div> : null}
                  </td>
                  <td>
                    {e.decision ? (
                      <Pastille ton="succes">{LIBELLES_DECISION[e.decision] ?? formaterCode(e.decision)}</Pastille>
                    ) : (
                      <Pastille ton="danger" pulse>À décider</Pastille>
                    )}
                  </td>
                  <td className="actions-ligne">
                    {!e.decision ? (
                      <button
                        className="bouton compact"
                        onClick={() => { setCible(e); setDecision('RELIVRAISON'); setEchec(null); }}
                      >
                        Décider
                      </button>
                    ) : (
                      <span className="discret">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {cible && (
        <Modale titre={`Arbitrer l’échec · ${cible.codeSuivi}`} onFermer={() => { if (!envoi) setCible(null); }}>
          <form className="formulaire" onSubmit={e => { e.preventDefault(); void decider(); }}>
            <p className="discret">
              Commerce : <strong>{cible.nomCommerce}</strong> ({cible.nomZone}) · Motif : <strong>{formaterCode(cible.motif)}</strong>
            </p>
            {echec && <Alerte message={echec} />}
            <label className="champ">
              <span>Décision opérationnelle</span>
              <select value={decision} disabled={envoi} onChange={e => setDecision(e.target.value)}>
                {DECISIONS.map(d => <option key={d.valeur} value={d.valeur}>{d.libelle}</option>)}
              </select>
            </label>
            <label className="champ">
              <span>Commentaire d’audit</span>
              <textarea value={commentaire} rows={3} disabled={envoi} onChange={e => setCommentaire(e.target.value)} placeholder="Précisions pour le suivi comptable et partenaire…" />
            </label>
            <div className="pied-modale">
              <button type="button" className="bouton secondaire" disabled={envoi} onClick={() => setCible(null)}>Annuler</button>
              <button className="bouton succes" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer la décision'}</button>
            </div>
          </form>
        </Modale>
      )}
    </>
  );
}

function motifFrequent(motifs: string[]): string {
  const n = motifs.reduce<Record<string, number>>((a, m) => { a[m] = (a[m] ?? 0) + 1; return a; }, {});
  const [m] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] ?? ['—'];
  return formaterCode(m);
}
