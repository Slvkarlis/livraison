import { useMemo, useState } from 'react';
import { api, type ReclamationVue } from '../api';
import { Chiffre, Pastille, Puce, StatHero, StatTuile } from '../composants/luxe';
import { Alerte, EnTete, EtatTableau, Modale, useDonnees } from '../composants/ui';
import { formatMontant } from '../format';

const IMPUTATIONS = [
  { valeur: 'PARTENAIRE', libelle: 'Le commerce partenaire' },
  { valeur: 'COURSIER', libelle: 'Le coursier' },
  { valeur: 'RESPONSABLE', libelle: 'FleetPulse (geste commercial)' },
];

export default function Reclamations() {
  const { donnees, erreur, chargement, recharger } = useDonnees(api.reclamations);
  const [filtre, setFiltre] = useState<'OUVERTES' | 'TRAITEES' | 'TOUTES'>('TOUTES');
  const [cible, setCible] = useState<ReclamationVue | null>(null);
  const [montant, setMontant] = useState('');
  const [imputation, setImputation] = useState('PARTENAIRE');
  const [commentaire, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);

  const liste = useMemo(() => donnees ?? [], [donnees]);
  const ouvertes = liste.filter(r => !r.decideeLe).length;

  const visibles = useMemo(() => {
    if (filtre === 'OUVERTES') return liste.filter(r => !r.decideeLe);
    if (filtre === 'TRAITEES') return liste.filter(r => !!r.decideeLe);
    return [...liste].sort((a, b) => Number(!!a.decideeLe) - Number(!!b.decideeLe));
  }, [liste, filtre]);

  function ouvrir(r: ReclamationVue) {
    setCible(r);
    setMontant(String(r.montantDemande));
    setImputation('PARTENAIRE');
    setCommentaire('');
    setEchec(null);
  }

  async function decider(rejet: boolean) {
    if (!cible) return;
    setEnvoi(true);
    setEchec(null);
    try {
      await api.decisionReclamation(cible.id, rejet ? 0 : Number(montant), rejet ? null : imputation, commentaire);
      setCible(null);
      await recharger();
    } catch (e) {
      setEchec((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <>
      <EnTete titre="Réclamations clients" sousTitre="Arbitrage financier, remboursements et imputations comptables au ledger.">
        <button className="bouton secondaire" disabled={chargement} onClick={() => void recharger()}>
          Actualiser
        </button>
      </EnTete>

      {donnees && (
        <div className="bande-vedette">
          <StatHero
            legende="Réclamations ouvertes"
            valeur={<Chiffre valeur={ouvertes} />}
            pastille="Finance"
            note={<><b>{liste.length}</b> dossier{liste.length > 1 ? 's' : ''} reçu{liste.length > 1 ? 's' : ''} au total</>}
          />
          <StatTuile
            legende="Montant demandé"
            valeur={<Chiffre valeur={liste.reduce((s, r) => s + r.montantDemande, 0)} format={v => v.toFixed(3).replace('.', ',')} />}
            unite="DT"
            note="cumul des demandes clients"
            ton="accent"
            delta="Litiges"
          />
          <StatTuile
            legende="Total remboursé"
            valeur={<Chiffre valeur={liste.reduce((s, r) => s + (r.montantRembourse ?? 0), 0)} format={v => v.toFixed(3).replace('.', ',')} />}
            unite="DT"
            note="imputé au ledger après décision"
            ton="succes"
            delta="Clôturées"
          />
        </div>
      )}

      <div className="filtres">
        <Puce libelle="Toutes" active={filtre === 'TOUTES'} onClick={() => setFiltre('TOUTES')} compte={liste.length} />
        <Puce libelle="À traiter" active={filtre === 'OUVERTES'} onClick={() => setFiltre('OUVERTES')} compte={ouvertes} />
        <Puce libelle="Clôturées" active={filtre === 'TRAITEES'} onClick={() => setFiltre('TRAITEES')} compte={liste.length - ouvertes} />
      </div>

      <div className="carte">
        <EtatTableau
          chargement={chargement}
          erreur={erreur}
          vide={!visibles.length}
          messageVide="Aucune réclamation à afficher."
          onReessayer={() => void recharger()}
        />
        {!!visibles.length && (
          <table>
            <thead>
              <tr>
                <th>Commande</th>
                <th>Nature</th>
                <th>Description client</th>
                <th className="nombre">Demandé</th>
                <th>Statut</th>
                <th className="actions-ligne">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map(r => (
                <tr key={r.id}>
                  <td className="mono"><strong>{r.codeSuivi}</strong></td>
                  <td><strong>{r.type.replace(/_/g, ' ')}</strong></td>
                  <td>{r.description}</td>
                  <td className="nombre mono"><strong>{formatMontant(r.montantDemande)}</strong></td>
                  <td>
                    {r.decideeLe ? (
                      <Pastille ton="succes">
                        {r.montantRembourse && r.montantRembourse > 0 ? `Remboursé (${formatMontant(r.montantRembourse)})` : 'Rejetée'}
                      </Pastille>
                    ) : (
                      <Pastille ton="accent" pulse>Ouverte</Pastille>
                    )}
                  </td>
                  <td className="actions-ligne">
                    {!r.decideeLe ? (
                      <button className="bouton compact" onClick={() => ouvrir(r)}>Traiter</button>
                    ) : (
                      <span className="discret">Clôturée</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {cible && (
        <Modale titre={`Traiter la réclamation · ${cible.codeSuivi}`} onFermer={() => { if (!envoi) setCible(null); }}>
          <form className="formulaire" onSubmit={e => { e.preventDefault(); void decider(false); }}>
            {echec && <Alerte message={echec} />}
            <label className="champ">
              <span>Montant à rembourser (DT)</span>
              <input type="number" min="0" step="0.001" value={montant} disabled={envoi} onChange={e => setMontant(e.target.value)} />
            </label>
            <label className="champ">
              <span>Imputation comptable</span>
              <select value={imputation} disabled={envoi} onChange={e => setImputation(e.target.value)}>
                {IMPUTATIONS.map(i => <option key={i.valeur} value={i.valeur}>{i.libelle}</option>)}
              </select>
            </label>
            <label className="champ">
              <span>Justification</span>
              <textarea value={commentaire} rows={3} disabled={envoi} onChange={e => setCommentaire(e.target.value)} />
            </label>
            <div className="pied-modale">
              <button className="bouton secondaire" type="button" disabled={envoi} onClick={() => void decider(true)}>Rejeter la demande</button>
              <button className="bouton succes" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Valider le remboursement'}</button>
            </div>
          </form>
        </Modale>
      )}
    </>
  );
}
