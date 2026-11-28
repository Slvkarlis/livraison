import { useCallback, useEffect, useState } from 'react';
import { http } from '../api';
import { Modale, useDonnees } from './ui';
import { valeurBi } from '../../../mobile/packages/shared/src/bi';

interface Seuil { type: string; libelle: string; unite: string; valeur: number; maximum: number; actif: boolean }
interface AlerteSeuil { id: number; type: string; objet: string; valeur: number; seuil: number; unite: string; declencheeLe: string; observeeLe: string }

export default function CockpitAlertes({ finance = false }: { finance?: boolean }) {
  const [reglagesOuverts, setReglagesOuverts] = useState(false);
  const [succes, setSucces] = useState('');
  const chemin = finance ? '/api/admin/finance/bi' : '/api/admin/bi';

  const charger = useCallback(async () => {
    const [seuils, alertes] = await Promise.all([
      http.request<Seuil[]>('GET', chemin + '/seuils'),
      http.request<AlerteSeuil[]>('GET', chemin + '/alertes'),
    ]);
    return { seuils, alertes };
  }, [chemin]);

  const { donnees: d, erreur, chargement, recharger } = useDonnees(charger);

  useEffect(() => {
    const delai = window.setInterval(() => void recharger(), 30_000);
    return () => window.clearInterval(delai);
  }, [recharger]);

  const nbAlertes = d?.alertes.length ?? 0;

  return (
    <>
      <section
        className={`bi-bandeau-alertes ${nbAlertes > 0 ? 'en-alerte' : 'nominal'}`}
        aria-label="Cockpit des alertes"
      >
        <div className="bi-bandeau-gauche">
          <span className="bi-bandeau-icone" aria-hidden="true">
            {nbAlertes > 0 ? '!' : '✓'}
          </span>
          <div>
            <strong>
              {chargement && !d
                ? 'Vérification des seuils de surveillance…'
                : erreur
                  ? 'Surveillance momentanément indisponible'
                  : nbAlertes > 0
                    ? `${nbAlertes} dépassement${nbAlertes > 1 ? 's' : ''} de seuil actif${nbAlertes > 1 ? 's' : ''} (${finance ? 'Finance' : 'Opérations'})`
                    : `Tous les indicateurs ${finance ? 'financiers' : 'opérationnels'} sont dans les seuils normaux`}
            </strong>
            <small>Contrôle automatique toutes les 30 secondes (heure de Tunis)</small>
          </div>
        </div>

        <div className="actions">
          {erreur && (
            <button type="button" className="bouton secondaire compact" onClick={() => void recharger()}>
              Réessayer
            </button>
          )}
          {d && (
            <button
              type="button"
              className="bouton secondaire compact"
              onClick={() => { setSucces(''); setReglagesOuverts(true); }}
            >
              Configurer les seuils ({d.seuils.filter(s => s.actif).length})
            </button>
          )}
        </div>
      </section>

      {d && nbAlertes > 0 && (
        <div className="bi-alertes" aria-label="Valeurs et seuils dépassés">
          {d.alertes.map(a => (
            <article className="bi-alerte" key={a.id}>
              <small>
                {new Intl.DateTimeFormat('fr-FR', {
                  timeZone: 'Africa/Tunis',
                  dateStyle: 'short',
                  timeStyle: 'short',
                  hourCycle: 'h23',
                }).format(new Date(a.declencheeLe))}
              </small>
              <strong>{d.seuils.find(s => s.type === a.type)?.libelle ?? a.type}</strong>
              <span>{a.objet}</span>
              <p>
                <strong>{valeurBi(a.valeur, ' ' + a.unite)}</strong> · seuil{' '}
                {a.type === 'COUVERTURE_ZONE' ? 'minimum ' : 'maximum '}
                {valeurBi(a.seuil, ' ' + a.unite)}
              </p>
            </article>
          ))}
        </div>
      )}

      {reglagesOuverts && d && (
        <Modale
          titre={`Seuils d’alerte · ${finance ? 'Finance' : 'Opérations'}`}
          onFermer={() => setReglagesOuverts(false)}
        >
          <p className="discret" style={{ marginBottom: 14 }}>
            Une alerte est levée automatiquement dès qu’un indicateur franchit son seuil. Toute modification est tracée au journal d’audit.
          </p>
          {succes && <p className="succes" role="status" style={{ marginBottom: 12 }}>{succes}</p>}
          <div style={{ display: 'grid', gap: 14 }}>
            {d.seuils.map(s => (
              <FormulaireSeuil
                key={`${s.type}-${s.valeur}-${s.actif}`}
                seuil={s}
                chemin={chemin}
                onSauve={() => {
                  setSucces('Seuil mis à jour.');
                  void recharger();
                }}
              />
            ))}
          </div>
        </Modale>
      )}
    </>
  );
}

function FormulaireSeuil({ seuil, chemin, onSauve }: { seuil: Seuil; chemin: string; onSauve: () => void }) {
  const [valeur, setValeur] = useState(String(seuil.valeur));
  const [actif, setActif] = useState(seuil.actif);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  return (
    <form
      className="bi-seuil-carte"
      onSubmit={async e => {
        e.preventDefault();
        setEnvoi(true);
        setErreur('');
        try {
          await http.request('PUT', `${chemin}/seuils/${seuil.type}`, { valeur: Number(valeur), actif });
          onSauve();
        } catch (err) {
          setErreur((err as Error).message);
        } finally {
          setEnvoi(false);
        }
      }}
    >
      <div className="bi-seuil-haut">
        <strong>{seuil.libelle}</strong>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
          <input type="checkbox" checked={actif} disabled={envoi} onChange={e => setActif(e.target.checked)} />
          Actif
        </label>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <input
          type="number"
          required
          min="0"
          max={seuil.maximum}
          step="0.001"
          value={valeur}
          disabled={envoi}
          onChange={e => setValeur(e.target.value)}
          aria-label={`${seuil.libelle} (${seuil.unite})`}
        />
        <span className="mono discret" style={{ minWidth: 36 }}>{seuil.unite}</span>
        <button className="bouton compact" disabled={envoi}>
          {envoi ? '…' : 'Sauver'}
        </button>
      </div>
      {erreur && <p role="alert" style={{ color: 'var(--danger)', fontSize: 12.5 }}>{erreur}</p>}
    </form>
  );
}
