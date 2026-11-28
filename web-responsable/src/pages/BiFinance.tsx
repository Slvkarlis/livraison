import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { biApi } from '../biApi';
import { FiltresBi, Indicateur, NavigationBi } from '../composants/BiCommun';
import CockpitAlertes from '../composants/CockpitAlertes';
import { Panneau, Pastille } from '../composants/luxe';
import { EnTete, EtatTableau, useDonnees } from '../composants/ui';
import { filtreBi, periodeParDefaut, valeurBi } from '../../../mobile/packages/shared/src/bi';

export default function BiFinance() {
  const initial = periodeParDefaut();
  const [debut, setDebut] = useState(initial.debut);
  const [fin, setFin] = useState(initial.fin);
  const [query, setQuery] = useState(filtreBi(initial.debut, initial.fin));

  const charger = useCallback(() => biApi.finance(query), [query]);
  const { donnees: d, erreur, chargement, recharger } = useDonnees(charger);

  const vide =
    !!d &&
    [
      d.gmv,
      d.commissionsNettes,
      d.margeLivraison,
      d.cashEnCirculation,
      d.reversementsAEffectuer,
      d.remunerationsAEffectuer,
      d.reversementsEffectues,
      d.remunerationsEffectuees,
      d.articlesVendus,
    ].every(v => v === 0);

  const resultatNet =
    d && d.commissionsNettes != null && d.margeLivraison != null
      ? Math.round((d.commissionsNettes + d.margeLivraison) * 1000) / 1000
      : null;

  const gmvNum = Math.max(0, d?.gmv ?? 0);
  const commNum = Math.max(0, d?.commissionsNettes ?? 0);
  const partCommerces = Math.max(0, gmvNum - commNum);
  const coutCoursiers = Math.max(0, (d?.remunerationsAEffectuer ?? 0) + (d?.remunerationsEffectuees ?? 0));
  const totalFlux = Math.max(1, partCommerces + commNum + coutCoursiers);

  return (
    <div className="bi-page">
      <EnTete
        titre="BI Finance"
        sousTitre="Synthèse de rentabilité, répartition économique et suivi des engagements de trésorerie."
      >
        <Link className="bouton secondaire" to="/finance">
          Ouvrir Caisse & Closing →
        </Link>
      </EnTete>

      <NavigationBi />
      <CockpitAlertes finance />

      <FiltresBi
        debut={debut}
        fin={fin}
        onDebut={setDebut}
        onFin={setFin}
        chargement={chargement}
        onValider={() => {
          const q = filtreBi(debut, fin);
          if (q === query) void recharger();
          else setQuery(q);
        }}
      />

      <EtatTableau
        chargement={chargement}
        erreur={erreur}
        vide={vide}
        messageVide="Aucune écriture financière sur cette période. Sélectionnez une plage plus large (ex. 30 j ou 90 j)."
        onReessayer={() => void recharger()}
      />

      {d && !chargement && !erreur && !vide && (
        <>
          {/* 1. Les 4 indicateurs cles de rentabilite (grille equilibree 4 colonnes) */}
          <div className="bi-grille-4" role="status" aria-label={`Résultats du ${d.periode.debut} au ${d.periode.fin}`}>
            <Indicateur
              vedette
              titre="Volume d’affaires (GMV)"
              valeur={d.gmv}
              unite=" DT"
              legende={`${valeurBi(d.articlesVendus)} article(s) livré(s) du ${d.periode.debut} au ${d.periode.fin} (hors frais).`}
            />
            <Indicateur
              titre="Commissions nettes"
              valeur={d.commissionsNettes}
              unite=" DT"
              ton="succes"
              legende={
                gmvNum > 0 && d.commissionsNettes != null
                  ? `Taux moyen effectif : ${((d.commissionsNettes / gmvNum) * 100).toFixed(1).replace('.', ',')} % des ventes.`
                  : 'Revenu de commission prélevé sur les commandes livrées.'
              }
            />
            <Indicateur
              titre="Marge de livraison"
              valeur={d.margeLivraison}
              unite=" DT"
              ton={(d.margeLivraison ?? 0) < 0 ? 'danger' : 'succes'}
              legende="Écart entre les frais payés par les clients et la rémunération des coursiers."
            />
            <Indicateur
              titre="Contribution nette"
              valeur={resultatNet}
              unite=" DT"
              ton={(resultatNet ?? 0) < 0 ? 'danger' : 'succes'}
              legende="Commissions nettes + marge logistique générées sur la période."
            />
          </div>

          {/* 2. Barre visuelle de repartition des flux economiques */}
          <Panneau
            titre="Répartition économique des flux"
            action={<Pastille ton="neutre">{d.periode.debut} → {d.periode.fin}</Pastille>}
          >
            <div className="bi-repartition" aria-hidden="true">
              <span style={{ width: `${(partCommerces / totalFlux) * 100}%`, background: '#15171A' }} />
              <span style={{ width: `${(commNum / totalFlux) * 100}%`, background: '#1F7A4D' }} />
              <span style={{ width: `${(coutCoursiers / totalFlux) * 100}%`, background: '#F2B233' }} />
            </div>
            <div className="bi-legende-puces">
              <span>
                <i style={{ background: '#15171A' }} /> Part nette commerçants : <strong>{valeurBi(partCommerces, ' DT')}</strong>
              </span>
              <span>
                <i style={{ background: '#1F7A4D' }} /> Commissions FleetPulse : <strong>{valeurBi(d.commissionsNettes, ' DT')}</strong>
              </span>
              <span>
                <i style={{ background: '#F2B233' }} /> Rémunérations coursiers : <strong>{valeurBi(coutCoursiers, ' DT')}</strong>
              </span>
            </div>
          </Panneau>

          {/* 3. Tresorerie en attente vs Reglements clotures (2 panneaux clairs cote a cote) */}
          <div className="bi-duo" style={{ marginTop: 18 }}>
            <Panneau
              titre="Trésorerie & engagements en cours"
              action={<Pastille ton={(d.cashEnCirculation ?? 0) > 0 ? 'accent' : 'succes'}>État actuel</Pastille>}
            >
              <div className="bi-liste-lignes">
                <div className="bi-ligne-flux">
                  <div>
                    <strong>Espèces en circulation (COD)</strong>
                    <small>Encaissées par les livreurs et non encore déposées en caisse</small>
                  </div>
                  <span className="bi-ligne-montant" style={{ color: (d.cashEnCirculation ?? 0) > 0 ? 'var(--accent-fonce)' : 'inherit' }}>
                    {valeurBi(d.cashEnCirculation, ' DT')}
                  </span>
                </div>

                <div className="bi-ligne-flux">
                  <div>
                    <strong>Reversements partenaires à clôturer</strong>
                    <small>Commandes rapprochées en attente du prochain closing</small>
                  </div>
                  <span className="bi-ligne-montant">{valeurBi(d.reversementsAEffectuer, ' DT')}</span>
                </div>

                <div className="bi-ligne-flux">
                  <div>
                    <strong>Rémunérations coursiers à clôturer</strong>
                    <small>Missions livrées en attente du prochain relevé hebdomadaire</small>
                  </div>
                  <span className="bi-ligne-montant">{valeurBi(d.remunerationsAEffectuer, ' DT')}</span>
                </div>
              </div>
            </Panneau>

            <Panneau
              titre="Règlements clôturés sur la période"
              action={<Link to="/finance" style={{ fontSize: 12.5 }}>Voir le Ledger →</Link>}
            >
              <div className="bi-liste-lignes">
                <div className="bi-ligne-flux">
                  <div>
                    <strong>Reversements partenaires enregistrés</strong>
                    <small>Montants validés lors des clôtures de la période</small>
                  </div>
                  <span className="bi-ligne-montant" style={{ color: 'var(--succes)' }}>
                    {valeurBi(d.reversementsEffectues, ' DT')}
                  </span>
                </div>

                <div className="bi-ligne-flux">
                  <div>
                    <strong>Rémunérations coursiers enregistrées</strong>
                    <small>Relevés coursiers validés lors des clôtures de la période</small>
                  </div>
                  <span className="bi-ligne-montant" style={{ color: 'var(--succes)' }}>
                    {valeurBi(d.remunerationsEffectuees, ' DT')}
                  </span>
                </div>

                <div className="bi-ligne-flux" style={{ background: 'transparent', border: '1px dashed var(--bordure)' }}>
                  <div>
                    <strong> Volume d’articles livrés</strong>
                    <small>Total des unités remises aux clients finaux</small>
                  </div>
                  <span className="bi-ligne-montant">{valeurBi(d.articlesVendus)} art.</span>
                </div>
              </div>
            </Panneau>
          </div>

          <details className="bi-note-methodo">
            <summary>Règles comptables et périmètre des indicateurs</summary>
            <p>
              Le GMV mesure la valeur des articles vendus (hors frais de livraison) selon la date d’écriture au grand livre (ledger).
              La marge de livraison correspond aux frais de livraison facturés moins la rémunération coursier. Les soldes en attente reflètent l’état non clôturé à l’instant présent pour les livraisons de la période choisie.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
