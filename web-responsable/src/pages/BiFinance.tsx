import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { biApi } from '../biApi';
import { monterGraphesFinance, type GraphesFinance } from '../bi/graphesFinance';
import '../bi/graphesFinance.css';
import { NavigationBi } from '../composants/BiCommun';
import CockpitAlertes from '../composants/CockpitAlertes';
import { Panneau, Pastille } from '../composants/luxe';
import { EnTete, EtatTableau, useDonnees } from '../composants/ui';
import { filtreBi, periodeParDefaut, valeurBi } from '../../../mobile/packages/shared/src/bi';

/** Squelette des graphiques : graphesFinance.ts le remplit (attributs data-fp et data-graphe). */
function Graphes({ donnees }: { donnees: GraphesFinance }) {
  const racine = useRef<HTMLDivElement>(null);
  useEffect(() => (racine.current ? monterGraphesFinance(racine.current, donnees) : undefined), [donnees]);
  return (
    <div ref={racine}>
      <div className="bi-barre-filtres fp-filtres" role="group" aria-label="Période">
        <div className="bi-raccourcis" role="group" aria-label="Période" data-fp="periodes" />
        <div className="fp-plage"><span data-fp="plage" /></div>
        <span className="bi-champ-inline"><span>Comparé à la période précédente</span></span>
        <span className="fp-plage discret" data-fp="plage-prec" />
      </div>

      {/* 1. Vue d'ensemble : onglets de métriques + grand graphique annoté */}
      <section className="pn fp-hero" aria-label="Vue d’ensemble">
        <div className="fp-metriques" role="tablist" data-fp="metriques" />
        <div className="fp-hero-corps">
          <div className="fp-hero-tete">
            <div className="bg-legende" data-fp="legende-hero" />
            <div className="fp-segment" role="group" aria-label="Granularité" data-fp="granularite">
              <button type="button" data-g="jour" aria-pressed="true">Jour</button>
              <button type="button" data-g="semaine" aria-pressed="false">Semaine</button>
            </div>
            <button type="button" className="bg-bascule" data-tableau="hero">Tableau</button>
          </div>
          <div className="bg-zone" data-fp="hero" />
          <div className="fp-constats" data-fp="constats" />
        </div>
      </section>

      {/* 2. Par zone : même échelle, survol synchronisé */}
      <section className="pn bg-panneau">
        <div className="pn-h"><h2>Volume d’affaires par zone</h2><span className="fp-note">Même échelle pour toutes les zones · survol synchronisé avec le graphique principal</span></div>
        <div className="fp-zones" data-fp="zones" />
      </section>

      {/* 3. Cascade + chaleur */}
      <div className="bi-duo">
        <section className="pn bg-panneau" data-graphe="cascade">
          <div className="pn-h"><h2>Où va l’argent encaissé</h2><button type="button" className="bg-bascule">Tableau</button></div>
          <p className="bg-sous-titre">Du total payé par les clients à la contribution nette de FleetPulse.</p>
          <div className="bg-zone" data-zone />
        </section>
        <section className="pn bg-panneau" data-graphe="chaleur">
          <div className="pn-h"><h2>Quand les clients commandent</h2><button type="button" className="bg-bascule">Tableau</button></div>
          <p className="bg-sous-titre">Commandes moyennes par créneau d’une heure, selon le jour de la semaine.</p>
          <div className="bg-zone" data-zone />
        </section>
      </div>

      {/* 4. Commerces */}
      <section className="pn bg-panneau" data-graphe="commerces">
        <div className="pn-h"><h2>Commerces</h2><span className="fp-note" data-fp="note-commerces" /><button type="button" className="bg-bascule fp-lien" data-fp="voir-tout">Voir tout</button></div>
        <div className="bg-zone" data-zone />
      </section>

      {/* 5. Cash + écarts */}
      <div className="bi-duo">
        <section className="pn bg-panneau" data-graphe="cash">
          <div className="pn-h"><h2>Cash détenu par coursier</h2><span className="pl" data-ton="accent"><i />État actuel</span><button type="button" className="bg-bascule">Tableau</button></div>
          <p className="bg-sous-titre">Espèces encaissées non déposées, et ancienneté du plus vieil encaissement.</p>
          <div className="bg-zone" data-zone />
        </section>
        <section className="pn bg-panneau" data-graphe="ecarts">
          <div className="pn-h"><h2>Écarts de caisse</h2><button type="button" className="bg-bascule">Tableau</button></div>
          <p className="bg-sous-titre">Cash déposé moins cash attendu, par semaine : manques sous la ligne, surplus au-dessus.</p>
          <div className="bg-legende" data-legende />
          <div className="bg-zone" data-zone />
        </section>
      </div>
    </div>
  );
}

/** Engagements de trésorerie à l'instant présent (ledger), sous les graphiques. */
function Engagements() {
  const charger = useCallback(() => { const p = periodeParDefaut(); return biApi.finance(filtreBi(p.debut, p.fin)); }, []);
  const { donnees: d } = useDonnees(charger);
  if (!d) return null;
  return (
    <Panneau titre="Trésorerie & engagements en cours" action={<Pastille ton={(d.cashEnCirculation ?? 0) > 0 ? 'accent' : 'succes'}>État actuel</Pastille>}>
      <div className="bi-liste-lignes">
        <div className="bi-ligne-flux">
          <div><strong>Reversements partenaires à clôturer</strong><small>Commandes rapprochées en attente du prochain closing</small></div>
          <span className="bi-ligne-montant">{valeurBi(d.reversementsAEffectuer, ' DT')}</span>
        </div>
        <div className="bi-ligne-flux">
          <div><strong>Rémunérations coursiers à clôturer</strong><small>Missions livrées en attente du prochain relevé hebdomadaire</small></div>
          <span className="bi-ligne-montant">{valeurBi(d.remunerationsAEffectuer, ' DT')}</span>
        </div>
        <div className="bi-ligne-flux">
          <div><strong>Règlements enregistrés (30 derniers jours)</strong><small>Reversements partenaires et paiements coursiers clôturés</small></div>
          <span className="bi-ligne-montant" style={{ color: 'var(--succes)' }}>{valeurBi((d.reversementsEffectues ?? 0) + (d.remunerationsEffectuees ?? 0), ' DT')}</span>
        </div>
      </div>
    </Panneau>
  );
}

export default function BiFinance() {
  const { donnees, erreur, chargement, recharger } = useDonnees(biApi.graphesFinance);
  const vide = !!donnees && donnees.jours.every(j => j.gmv === 0 && j.creees === 0);

  return (
    <div className="bi-page">
      <EnTete titre="BI Finance" sousTitre="Rentabilité, flux et trésorerie de la plateforme.">
        <Link className="bouton secondaire" to="/finance">Ouvrir Caisse & Closing →</Link>
      </EnTete>
      <NavigationBi />
      <CockpitAlertes finance />
      <EtatTableau chargement={chargement} erreur={erreur} vide={vide}
        messageVide="Aucune commande sur les 16 dernières semaines : les graphiques apparaîtront avec les premières livraisons."
        onReessayer={() => void recharger()} />
      {donnees && !vide && <Graphes donnees={donnees} />}
      <Engagements />
      <details className="bi-note-methodo">
        <summary>Règles comptables et périmètre des indicateurs</summary>
        <p>
          Volume d’affaires (GMV) : articles des commandes livrées, hors frais, à la date de livraison (heure de Tunis). Revenus FleetPulse :
          commission sur les ventes + marge de livraison (frais facturés − rémunération coursier). Commandes créées et taux de refus : par date de
          création. Pluie : relevés Open-Meteo (ou pluie simulée des données de démonstration). Le cash et les écarts de caisse sont l’état actuel.
        </p>
      </details>
    </div>
  );
}
