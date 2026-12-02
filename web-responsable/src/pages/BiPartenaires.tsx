import { formatPeriode } from '../format';
import { biApi } from '../biApi';
import { FiltresBi, Indicateur, NavigationBi } from '../composants/BiCommun';
import { Panneau, Pastille } from '../composants/luxe';
import { EnTete, EtatTableau } from '../composants/ui';
import { useBi } from '../composants/useBi';
import { valeurBi } from '../../../mobile/packages/shared/src/bi';

export default function BiPartenaires() {
  const b = useBi(biApi.partenaires);
  const d = b.donnees;

  const totalCommandes = d?.partenaires.reduce((s, p) => s + p.commandes, 0) ?? 0;
  const totalAcceptees = d?.partenaires.reduce((s, p) => s + p.acceptees, 0) ?? 0;

  return (
    <div className="bi-page">
      <EnTete titre="BI Partenaires" sousTitre="Qualité de service, temps de préparation réels et classement des commerces." />

      <NavigationBi />

      <FiltresBi
        debut={b.debut}
        fin={b.fin}
        onDebut={b.setDebut}
        onFin={b.setFin}
        chargement={b.chargement}
        onValider={b.appliquer}
      />

      <EtatTableau
        chargement={b.chargement}
        erreur={b.erreur}
        vide={!d?.partenaires.length}
        messageVide="Aucun commerce partenaire actif sur cette période."
        onReessayer={() => void b.recharger()}
      />

      {d && !b.chargement && !b.erreur && d.partenaires.length > 0 && (
        <>
          <div className="bi-grille-4" role="status">
            <Indicateur
              vedette
              titre="Partenaires actifs"
              valeur={d.partenaires.length}
              legende={`Commerces ayant reçu des commandes (${formatPeriode(d.periode.debut, d.periode.fin)})`}
            />
            <Indicateur
              titre="Commandes reçues"
              valeur={totalCommandes}
              ton="accent"
              legende="Volume cumulé adressé aux commerces partenaires"
            />
            <Indicateur
              titre="Commandes acceptées" info="Commandes acceptées par les commerces ; le reste a été refusé ou a expiré sans réponse."
              valeur={totalAcceptees}
              ton="succes"
              legende="Prises en charge confirmées en boutique"
            />
            <Indicateur
              titre="Meilleur commerce"
              valeur={d.partenaires[0]?.noteMoyenne ?? null}
              unite=" / 5"
              ton="succes"
              legende={d.partenaires[0] ? `${d.partenaires[0].nomCommerce} (${d.partenaires[0].nombreNotes} avis)` : '—'}
            />
          </div>

          <Panneau
            titre="Classement qualité et rapidité de préparation"
            action={<Pastille ton="neutre">{d.partenaires.length} commerce(s)</Pastille>}
          >
            <div className="tableau">
              <table>
                <thead>
                  <tr>
                    <th>Rang</th>
                    <th>Commerce</th>
                    <th className="nombre">Commandes</th>
                    <th>Taux d’acceptation</th>
                    <th>Taux de refus</th>
                    <th>Préparation (annoncée / réelle)</th>
                    <th>Satisfaction</th>
                    <th>Motifs de refus</th>
                  </tr>
                </thead>
                <tbody>
                  {d.partenaires.map(p => (
                    <tr key={p.id}>
                      <td className="mono">
                        <strong>{p.classement ? `#${p.classement}` : '—'}</strong>
                      </td>
                      <td><strong>{p.nomCommerce}</strong></td>
                      <td className="nombre mono">{p.commandes}</td>
                      <td>
                        <Pastille ton={(p.tauxAcceptation ?? 100) >= 85 ? 'succes' : 'accent'}>
                          {valeurBi(p.tauxAcceptation, ' %')} ({p.acceptees})
                        </Pastille>
                      </td>
                      <td className="mono">
                        {p.refusees > 0 ? (
                          <Pastille ton="danger">{valeurBi(p.tauxRefus, ' %')} ({p.refusees})</Pastille>
                        ) : (
                          <span className="discret">0 %</span>
                        )}
                      </td>
                      <td className="mono">
                        {valeurBi(p.preparationEstimeeMinutes, ' min')} / <strong>{valeurBi(p.preparationReelleMinutes, ' min')}</strong>
                      </td>
                      <td>
                        {p.noteMoyenne != null ? (
                          <span><strong>{valeurBi(p.noteMoyenne, ' / 5')}</strong> <small className="discret">({p.nombreNotes})</small></span>
                        ) : (
                          <span className="discret">Aucun avis</span>
                        )}
                      </td>
                      <td className="discret">
                        {p.motifs.map(m => `${m.motif} (${m.commandes})`).join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panneau>

          <details className="bi-note-methodo">
            <summary>Calcul des temps de préparation et du classement</summary>
            <p>
              Les taux d’acceptation et de refus portent sur les commandes ayant fait l’objet d’une décision commerçant.
              La durée réelle compare l’acceptation à la mise à l’état « Prête ». Le classement trie par note moyenne décroissante puis par nombre d’avis.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
