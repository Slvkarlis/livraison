import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { CarteVille3D } from '../composants/CarteVille3D';
import { Chiffre, FriseTrajet, LigneCommande, Panneau, Pastille, StatHero, StatTuile } from '../composants/luxe';
import { EN_COURS, EN_ROUTE, heure, initiale, progression, tonStatut } from '../composants/statuts';
import { EtatTableau, useDonnees } from '../composants/ui';
import { formatDistance, formatMontant, STATUTS } from '../format';
import { useSession } from '../session';
import type { Livraison } from '../types';

/** Tour de controle operationnelle du Responsable : priorites immediates, pipeline temps reel et suivi des zones. */
export default function Accueil() {
  const { profil } = useSession();
  const navigate = useNavigate();
  const [filtreFlux, setFiltreFlux] = useState<'TOUTES' | 'ACTIVES'>('ACTIVES');

  const commandes = useDonnees(api.livraisons);
  const chargerContexte = useCallback(async () => {
    const [ech, sup, cpt] = await Promise.allSettled([api.echecs(), api.supervision(), api.comptes()]);
    return {
      echecs: ech.status === 'fulfilled' && Array.isArray(ech.value) ? ech.value : [],
      supervision: sup.status === 'fulfilled' ? sup.value : null,
      comptes: cpt.status === 'fulfilled' && Array.isArray(cpt.value) ? cpt.value : [],
    };
  }, []);
  const contexte = useDonnees(chargerContexte);

  const liste: Livraison[] = commandes.donnees ?? [];
  const livrees = liste.filter(c => c.statut === 'LIVREE');
  const enCours = liste.filter(c => EN_COURS.includes(c.statut));
  const terminees = liste.filter(c => ['LIVREE', 'ECHEC', 'RETOURNEE'].includes(c.statut));
  const reussite = terminees.length ? Math.round((livrees.length / terminees.length) * 100) : 0;

  const aDecider = (contexte.donnees?.echecs ?? []).filter(e => !e.decision);
  const sansLivreur = contexte.donnees?.supervision?.enAttente ?? [];
  const alertesDispatch = sansLivreur.filter(c => c.alerte).length;
  const dossiersAttente = (contexte.donnees?.comptes ?? []).filter(c => c.statut === 'EN_ATTENTE').length;
  const livreursActifs = contexte.donnees?.supervision?.livreurs.length ?? 0;
  const lotsActifs = contexte.donnees?.supervision?.lots.length ?? 0;

  const montantLivre = livrees.reduce((s, c) => s + (c.montantTotal ?? 0), 0);
  const sourceFlux = filtreFlux === 'ACTIVES' && enCours.length > 0 ? enCours : liste;
  const recentes = [...sourceFlux].sort((a, b) => b.id - a.id).slice(0, 6);
  const enRoute = [...liste].filter(c => EN_ROUTE.includes(c.statut)).sort((a, b) => b.id - a.id)[0];
  const parJour = derniersJours(liste);

  // Entonnoir temps reel des 5 phases cles pour detecter les goulots d'etranglement
  const nbAttenteCommerce = liste.filter(c => c.statut === 'PENDING_PARTNER').length;
  const nbPreparation = liste.filter(c => c.statut === 'ACCEPTEE' || c.statut === 'EN_PREPARATION').length;
  const nbACollecter = liste.filter(c => c.statut === 'PRETE' || c.statut === 'AFFECTEE').length;
  const nbEnLivraison = liste.filter(c => ['RECUPEREE', 'EN_COURS', 'A_PROXIMITE', 'ARRIVEE'].includes(c.statut)).length;
  const basePipeline = Math.max(1, liste.length);

  const parZone = Object.entries(liste.reduce<Record<string, number>>((acc, c) => {
    const z = c.zoneNom ?? 'Hors zone'; acc[z] = (acc[z] ?? 0) + 1; return acc;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxZone = Math.max(1, ...parZone.map(([, n]) => n));

  const h = new Date().getHours();
  const salut = h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour';

  function toutActualiser() {
    void commandes.recharger();
    void contexte.recharger();
  }

  return (
    <>
      <header className="tdb-titre">
        <h1>
          {salut} {profil?.prenom ?? ''}
          <span>Tour de contrôle des opérations {h >= 18 ? 'ce soir' : 'en direct'}.</span>
        </h1>
        <div className="actions">
          <button type="button" className="bouton secondaire" onClick={toutActualiser} disabled={commandes.chargement}>
            Actualiser
          </button>
          <Link className="bouton secondaire" to="/suivi-live">Carte GPS Live</Link>
          <Link className="bouton" to="/dispatch">
            Pilotage Dispatch <span className="fleche" aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      {/* 1. File de priorites immediates du Responsable */}
      <section className="triage-grille" aria-label="Actions prioritaires">
        <Link
          to="/dispatch"
          className="triage-carte"
          data-urgence={alertesDispatch > 0 ? 'haute' : sansLivreur.length > 0 ? 'attention' : 'ok'}
        >
          <div className="triage-haut">
            <span className="triage-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round"><path d="M5 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm14-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 15l10-8M5 13V5h6" /></svg>
            </span>
            <Pastille ton={alertesDispatch > 0 ? 'danger' : sansLivreur.length > 0 ? 'accent' : 'succes'} pulse={sansLivreur.length > 0}>
              {alertesDispatch > 0 ? `${alertesDispatch} urgente(s)` : sansLivreur.length > 0 ? 'À affecter' : 'Fluide'}
            </Pastille>
          </div>
          <strong className="triage-valeur">{sansLivreur.length}</strong>
          <span className="triage-titre">Commandes sans livreur</span>
          <span className="triage-note">
            <span>{lotsActifs} lot{lotsActifs > 1 ? 's' : ''} actif{lotsActifs > 1 ? 's' : ''}</span>
            <span className="triage-lien">Ouvrir →</span>
          </span>
        </Link>

        <Link
          to="/echecs"
          className="triage-carte"
          data-urgence={aDecider.length > 0 ? 'haute' : 'ok'}
        >
          <div className="triage-haut">
            <span className="triage-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round"><path d="M12 9v4m0 4h.01M4.9 19h14.2L12 5 4.9 19z" /></svg>
            </span>
            <Pastille ton={aDecider.length > 0 ? 'danger' : 'succes'} pulse={aDecider.length > 0}>
              {aDecider.length > 0 ? 'Décision requise' : 'Aucun litige'}
            </Pastille>
          </div>
          <strong className="triage-valeur">{aDecider.length}</strong>
          <span className="triage-titre">Échecs à arbitrer</span>
          <span className="triage-note">
            <span>Relivraison, retour ou perte</span>
            <span className="triage-lien">Arbitrer →</span>
          </span>
        </Link>

        <Link
          to="/dossiers"
          className="triage-carte"
          data-urgence={dossiersAttente > 0 ? 'attention' : 'ok'}
        >
          <div className="triage-haut">
            <span className="triage-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round"><path d="M4 4h16v16H4zM8 8h8M8 12h8" /></svg>
            </span>
            <Pastille ton={dossiersAttente > 0 ? 'accent' : 'succes'}>
              {dossiersAttente > 0 ? 'En attente' : 'À jour'}
            </Pastille>
          </div>
          <strong className="triage-valeur">{dossiersAttente}</strong>
          <span className="triage-titre">Candidatures à valider</span>
          <span className="triage-note">
            <span>Partenaires & coursiers</span>
            <span className="triage-lien">Examiner →</span>
          </span>
        </Link>

        <Link
          to="/suivi-live"
          className="triage-carte"
          data-urgence="ok"
        >
          <div className="triage-haut">
            <span className="triage-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>
            </span>
            <Pastille ton="succes" pulse={livreursActifs > 0}>GPS Direct</Pastille>
          </div>
          <strong className="triage-valeur">{livreursActifs}</strong>
          <span className="triage-titre">Coursiers géolocalisés</span>
          <span className="triage-note">
            <span>Suivi 3D temps réel</span>
            <span className="triage-lien">Superviser →</span>
          </span>
        </Link>
      </section>

      {/* 2. Pipeline visuel du flux de commandes */}
      <Panneau
        titre="Pipeline des commandes en temps réel"
        action={<Link to="/commandes" style={{ fontSize: 13 }}>Explorer les {liste.length} commandes →</Link>}
      >
        <div className="pipeline-grille" style={{ marginBottom: 4 }}>
          <Link to="/commandes?vue=ATTENTE" className="pipeline-etape">
            <small>1. Attente commerce</small>
            <strong>{nbAttenteCommerce}</strong>
            <div className="pipeline-jauge"><span style={{ width: `${Math.min(100, (nbAttenteCommerce / basePipeline) * 100)}%` }} /></div>
          </Link>
          <Link to="/commandes?vue=EN_COURS" className="pipeline-etape">
            <small>2. En préparation</small>
            <strong>{nbPreparation}</strong>
            <div className="pipeline-jauge"><span style={{ width: `${Math.min(100, (nbPreparation / basePipeline) * 100)}%` }} /></div>
          </Link>
          <Link to="/dispatch" className="pipeline-etape" data-ton="violet">
            <small>3. Prêtes / Collecte</small>
            <strong>{nbACollecter}</strong>
            <div className="pipeline-jauge"><span style={{ width: `${Math.min(100, (nbACollecter / basePipeline) * 100)}%` }} /></div>
          </Link>
          <Link to="/suivi-live" className="pipeline-etape" data-ton="succes">
            <small>4. En route client</small>
            <strong>{nbEnLivraison}</strong>
            <div className="pipeline-jauge"><span style={{ width: `${Math.min(100, (nbEnLivraison / basePipeline) * 100)}%` }} /></div>
          </Link>
          <Link to="/commandes?vue=LIVREES" className="pipeline-etape" data-ton="succes">
            <small>5. Livrées</small>
            <strong>{livrees.length}</strong>
            <div className="pipeline-jauge"><span style={{ width: `${Math.min(100, (livrees.length / basePipeline) * 100)}%` }} /></div>
          </Link>
        </div>
      </Panneau>

      {/* 3. Indicateurs de performance */}
      <section className="tdb-heros" style={{ marginTop: 18 }}>
        <StatHero
          legende="Commandes livrées"
          valeur={<Chiffre valeur={livrees.length} />}
          note={<><b>{reussite} %</b> de taux de réussite sur {terminees.length} commande{terminees.length > 1 ? 's' : ''} clôturée{terminees.length > 1 ? 's' : ''} sur 7 jours</>}
        />
        <StatTuile
          legende="Flux actif"
          valeur={<Chiffre valeur={enCours.length} />}
          note="préparation, collecte ou livraison en cours"
          delta={`${liste.length} sur 7 jours`}
          ton="accent"
          serie={parJour}
        />
        <StatTuile
          legende="Volume livré"
          valeur={<Chiffre valeur={montantLivre} format={v => formatMontant(v).replace(/\s?DT$/, '')} />}
          unite="DT"
          note="chiffre d’affaires livré sur 7 jours, frais inclus"
          delta={aDecider.length ? `${aDecider.length} échec${aDecider.length > 1 ? 's' : ''} à décider` : 'Qualité nominale'}
          ton={aDecider.length ? 'danger' : 'succes'}
        />
      </section>

      {/* 4. Flux operationnel & couverture */}
      <section className="tdb-bas">
        <Panneau
          titre="Flux des commandes"
          action={
            <div className="actions" style={{ gap: 6 }}>
              <button
                type="button"
                className={`puce ${filtreFlux === 'ACTIVES' ? 'active' : ''}`}
                style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                onClick={() => setFiltreFlux('ACTIVES')}
              >
                En cours <span>{enCours.length}</span>
              </button>
              <button
                type="button"
                className={`puce ${filtreFlux === 'TOUTES' ? 'active' : ''}`}
                style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                onClick={() => setFiltreFlux('TOUTES')}
              >
                Toutes <span>{liste.length}</span>
              </button>
            </div>
          }
        >
          <EtatTableau
            chargement={commandes.chargement}
            erreur={commandes.erreur}
            vide={!recentes.length}
            messageVide="Aucune commande pour le moment."
            onReessayer={() => void commandes.recharger()}
          />
          {recentes.map((c, i) => (
            <LigneCommande
              key={c.id}
              rang={i}
              initiale={initiale(c)}
              titre={c.nomPartenaire ?? c.clientEmail}
              code={c.codeSuivi}
              zone={c.zoneNom ?? 'Hors zone'}
              heure={heure(c.dateCreation)}
              etat={STATUTS[c.statut].libelle}
              ton={tonStatut(c.statut)}
              montant={formatMontant(c.montantTotal)}
              onClick={() => navigate(`/commandes?id=${c.id}`)}
            />
          ))}
          {!!recentes.length && (
            <div className="tdb-pied">
              <Link to="/suivi-live">Suivre les coursiers sur la carte →</Link>
              <Link to="/commandes">Ouvrir le registre complet ({liste.length}) →</Link>
            </div>
          )}
        </Panneau>

        <div style={{ display: 'grid', gap: 18 }}>
          <div className="duo">
            <div className="duo-nuit">
              <CarteVille3D />
              <div className="in">
                <div className="h">
                  <strong>{enRoute ? 'Dernier trajet actif' : 'Aucune livraison en route'}</strong>
                  {enRoute && <Pastille ton="verre" pulse>{enRoute.codeSuivi}</Pastille>}
                </div>
                {enRoute ? (
                  <FriseTrajet
                    depart={heure(enRoute.creneauDebut)}
                    arrivee={heure(enRoute.creneauFin)}
                    duree={STATUTS[enRoute.statut].libelle}
                    de={enRoute.nomPartenaire ?? 'Départ'}
                    vers={enRoute.adresse}
                    distance={formatDistance(enRoute.distanceKm)}
                    progression={progression(enRoute.statut)}
                  />
                ) : (
                  <p style={{ color: 'var(--sur-nuit-discret)' }}>
                    Dès qu’un livreur récupère un colis en boutique, sa progression s’affiche ici.
                  </p>
                )}
              </div>
            </div>
            <div className="duo-jour">
              <span className="av">{enRoute ? initiale(enRoute) : '—'}</span>
              <div>
                <strong>{enRoute ? enRoute.nomPartenaire ?? 'Commande directe' : 'Flotte au repos'}</strong>
                <small>{enRoute ? `${enRoute.zoneNom ?? 'Hors zone'} · ${formatMontant(enRoute.montantTotal)}` : 'Aucun trajet en cours'}</small>
              </div>
              {enRoute && <Pastille ton="accent">{formatDistance(enRoute.distanceKm)}</Pastille>}
            </div>
          </div>

          <Panneau titre="Charge par zone géographique" action={<Link to="/zones" style={{ fontSize: 13 }}>Zones →</Link>}>
            {parZone.length === 0 ? (
              <p className="discret">Pas encore de données de zone.</p>
            ) : (
              <div className="barres">
                {parZone.map(([zone, n], i) => (
                  <div key={zone} className="barre-zone">
                    <span>{zone}</span>
                    <div className="piste">
                      <span style={{ width: `${(n / maxZone) * 100}%`, animationDelay: `${0.15 + i * 0.06}s` }} />
                    </div>
                    <b>{n}</b>
                  </div>
                ))}
              </div>
            )}
          </Panneau>
        </div>
      </section>
    </>
  );
}

function derniersJours(liste: Livraison[]): number[] {
  const jours = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toDateString();
  });
  return jours.map(j => liste.filter(c => new Date(c.dateCreation).toDateString() === j).length);
}
