import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { useSession } from '../session';
import { peutAudit, peutFinance, peutOperations } from '../sprint1';
import FrontierePage from './FrontierePage';

interface LienMenu {
  vers: string;
  libelle: string;
  motsCles: string;
  icone: string;
  enDirect?: boolean;
}

const LIENS: LienMenu[] = [
  { vers: '/accueil', libelle: 'Tour de contrôle', motsCles: 'tableau de bord accueil cockpit resume kpi', icone: 'M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zm10 0a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5zM4 15a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4zm10-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-7z' },
  { vers: '/suivi-live', libelle: 'Suivi en direct', motsCles: 'carte gps coursiers live temps reel', enDirect: true, icone: 'M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z' },
  { vers: '/commandes', libelle: 'Commandes', motsCles: 'livraisons suivi colis clients commerces', icone: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 7h6m-6 4h4' },
  { vers: '/dispatch', libelle: 'Dispatch', motsCles: 'affectation lots offres assigner sans livreur', icone: 'M13 3L4 14h7l-1 7 9-11h-7l1-7z' },
  { vers: '/quartier', libelle: 'Quartier', motsCles: 'voisins groupe mutualise reduction', icone: 'M17 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m14 0h4v-1.5a3.5 3.5 0 0 0-2.5-3.35M14 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zm6 2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z' },
  { vers: '/echecs', libelle: 'Échecs livraison', motsCles: 'incidents retour perte relivraison litige', icone: 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' },
  { vers: '/livreurs', libelle: 'Livreurs', motsCles: 'flotte coursiers affectation zones', icone: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m10-10a4 4 0 1 0-8 0 4 4 0 0 0 8 0zm6 2l2 2 4-4' },
  { vers: '/vehicules', libelle: 'Véhicules', motsCles: 'motos scooters voitures immatriculation flotte', icone: 'M5 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0zm10 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM3 17V11l2.5-5h11L19 11v6h-2m-8 0h6' },
  { vers: '/zones', libelle: 'Zones et frais', motsCles: 'couverture tarifs polygones carte', icone: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6zm6-3v15m6-12v15' },
  { vers: '/finance', libelle: 'Finance & Caisse', motsCles: 'caisse cash depots closing commissions ledger', icone: 'M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5zm-4 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0z' },
  { vers: '/reclamations', libelle: 'Réclamations', motsCles: 'remboursements clients imputation', icone: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z' },
  { vers: '/dossiers', libelle: 'Dossiers candidats', motsCles: 'candidatures validation partenaires coursiers', icone: 'M9 12l2 2 4-4m5 2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7' },
  { vers: '/comptes', libelle: 'Comptes & Accès', motsCles: 'utilisateurs suspension acces roles', icone: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4 1.5a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.18V22a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0-1.18-2.82H2a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 2.82-1.18V2a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 2.9 1.18l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0 1.18 2.82H22a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1.08z' },
  { vers: '/audit', libelle: 'Journal d’audit', motsCles: 'securite historique actions logs', icone: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' },
  { vers: '/bi-operations', libelle: 'BI Opérations', motsCles: 'statistiques delais zones performance', icone: 'M3 12h4l3-7 4 14 3-7h4' },
  { vers: '/bi-finance', libelle: 'BI Finance', motsCles: 'gmv marge chiffre affaires analytique', icone: 'M4 20V10m6 10V4m6 16v-8m6 8H2' },
  { vers: '/bi-partenaires', libelle: 'BI Partenaires', motsCles: 'commerces restaurants ventes', icone: 'M3 10l2-6h14l2 6M4 10v10h16V10M8 20v-6h5v6' },
  { vers: '/bi-coursiers', libelle: 'BI Coursiers', motsCles: 'productivite livreurs distances', icone: 'M12 3a9 9 0 1 0 9 9M12 3v9h9' },
  { vers: '/pilote', libelle: 'Pilote', motsCles: 'lancement indicateurs croissance', icone: 'M3 17l6-6 4 4 8-8M14 7h7v7' },
  { vers: '/previsions', libelle: 'Prévisions IA', motsCles: 'ia demande anticipation pic', icone: 'M4 19V5m0 14h16M8 15l3-4 3 2 5-6' },
  { vers: '/prospection', libelle: 'Prospection', motsCles: 'nouveaux commerces acquisition', icone: 'M16 16l5 5M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M7 10h6M10 7v6' },
  { vers: '/simulateur', libelle: 'Simulateur de lots', motsCles: 'test algorithme regroupement ia', icone: 'M4 6h6v6H4zm10 6h6v6h-6zM10 9h4m-2 0v6' },
];

interface GroupeMenu {
  id: string;
  titre: string;
  vers: string[];
  pliable?: boolean;
  ouvertParDefaut?: boolean;
}

const GROUPES: GroupeMenu[] = [
  { id: 'ops', titre: 'Opérations temps réel', vers: ['/accueil', '/suivi-live', '/commandes', '/dispatch', '/quartier', '/echecs'] },
  { id: 'flotte', titre: 'Flotte & Territoire', vers: ['/livreurs', '/vehicules', '/zones'], pliable: true, ouvertParDefaut: true },
  { id: 'finance', titre: 'Finance & Litiges', vers: ['/finance', '/reclamations'], pliable: true, ouvertParDefaut: true },
  { id: 'gouv', titre: 'Gouvernance', vers: ['/dossiers', '/comptes', '/audit'], pliable: true, ouvertParDefaut: false },
  { id: 'bi', titre: 'Analytique BI & IA', vers: ['/bi-operations', '/bi-finance', '/bi-partenaires', '/bi-coursiers', '/pilote', '/previsions', '/prospection', '/simulateur'], pliable: true, ouvertParDefaut: false },
];

const SELECTEUR_INCLINABLE = '.tdb-heros .inclinable';

interface PoulsOperationnel {
  sansLivreur: number;
  echecs: number;
  dossiers: number;
  reclamations: number;
}

export default function Layout({ modeDemo = false }: { modeDemo?: boolean }) {
  const { profil, deconnexion } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [compact, setCompact] = useState(false);
  const [sectionsOuvertes, setSectionsOuvertes] = useState<Record<string, boolean>>({
    flotte: true,
    finance: true,
    gouv: false,
    bi: false,
  });
  const [paletteOuverte, setPaletteOuverte] = useState(false);
  const [requete, setRequete] = useState('');
  const [indexActif, setIndexActif] = useState(0);
  const [pouls, setPouls] = useState<PoulsOperationnel>({ sansLivreur: 0, echecs: 0, dossiers: 0, reclamations: 0 });
  const champPalette = useRef<HTMLInputElement>(null);

  const ops = peutOperations(profil);
  const fin = peutFinance(profil);

  const rafraichirPouls = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    const prochain: PoulsOperationnel = { sansLivreur: 0, echecs: 0, dossiers: 0, reclamations: 0 };
    if (ops) {
      const [sup, ech, cpt] = await Promise.allSettled([api.supervision(), api.echecs(), api.comptes()]);
      if (sup.status === 'fulfilled' && Array.isArray(sup.value?.enAttente)) prochain.sansLivreur = sup.value.enAttente.length;
      if (ech.status === 'fulfilled' && Array.isArray(ech.value)) prochain.echecs = ech.value.filter(e => !e.decision).length;
      if (cpt.status === 'fulfilled' && Array.isArray(cpt.value)) prochain.dossiers = cpt.value.filter(c => c.statut === 'EN_ATTENTE').length;
    }
    if (fin) {
      const rec = await Promise.allSettled([api.reclamations()]);
      if (rec[0].status === 'fulfilled' && Array.isArray(rec[0].value)) prochain.reclamations = rec[0].value.filter(r => !r.decideeLe).length;
    }
    setPouls(prochain);
  }, [ops, fin]);

  useEffect(() => {
    const lancement = window.setTimeout(() => { void rafraichirPouls(); }, 250);
    const intervalle = window.setInterval(() => { void rafraichirPouls(); }, 25_000);
    return () => { window.clearTimeout(lancement); window.clearInterval(intervalle); };
  }, [rafraichirPouls]);

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOuverte(v => !v);
        setRequete('');
        setIndexActif(0);
      } else if (e.key === 'Escape' && paletteOuverte) {
        setPaletteOuverte(false);
      }
    };
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  }, [paletteOuverte]);

  useEffect(() => {
    if (paletteOuverte) window.setTimeout(() => champPalette.current?.focus(), 20);
  }, [paletteOuverte]);

  useEffect(() => {
    const actif = document.querySelector<HTMLElement>('.sidebar nav a.actif');
    const nav = actif?.closest('nav');
    if (!actif || !nav) return;
    const afficherActif = () => {
      if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: actif.offsetLeft - 24, behavior: 'instant' as ScrollBehavior });
    };
    afficherActif();
    const taille = new ResizeObserver(afficherActif);
    taille.observe(nav);
    return () => taille.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (pathname !== '/accueil') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const survol = (e: PointerEvent) => {
      if (media.matches) return;
      const cible = (e.target as HTMLElement).closest<HTMLElement>(SELECTEUR_INCLINABLE);
      if (!cible) return;
      const r = cible.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      cible.style.setProperty('--ry', (x * 5).toFixed(2) + 'deg');
      cible.style.setProperty('--rx', (-y * 4).toFixed(2) + 'deg');
    };
    const reinitialiser = () =>
      document.querySelectorAll<HTMLElement>(SELECTEUR_INCLINABLE).forEach(cible => {
        cible.style.removeProperty('--rx');
        cible.style.removeProperty('--ry');
      });
    media.addEventListener('change', reinitialiser);
    const sortie = (e: PointerEvent) => {
      const cible = (e.target as HTMLElement).closest<HTMLElement>(SELECTEUR_INCLINABLE);
      if (cible) {
        cible.style.setProperty('--rx', '0deg');
        cible.style.setProperty('--ry', '0deg');
      }
    };
    document.addEventListener('pointermove', survol);
    document.addEventListener('pointerout', sortie);
    return () => {
      document.removeEventListener('pointermove', survol);
      document.removeEventListener('pointerout', sortie);
      media.removeEventListener('change', reinitialiser);
      reinitialiser();
    };
  }, [pathname]);

  const aujourdhui = new Date().toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  const page = LIENS.find(l => pathname.startsWith(l.vers))?.libelle;
  const groupe = GROUPES.find(g => g.vers.some(v => pathname.startsWith(v)))?.titre;

  const visibles = useMemo(
    () =>
      LIENS.filter(lien =>
        lien.vers === '/audit'
          ? peutAudit(profil)
          : ['/finance', '/bi-finance', '/reclamations'].includes(lien.vers)
            ? peutFinance(profil)
            : peutOperations(profil),
      ),
    [profil],
  );

  const resultatsPalette = useMemo(() => {
    const q = requete.trim().toLowerCase();
    if (!q) return visibles;
    return visibles.filter(l => `${l.libelle} ${l.motsCles}`.toLowerCase().includes(q));
  }, [visibles, requete]);

  function badgePour(vers: string): { n: number; urgent?: boolean } | null {
    if (vers === '/dispatch' && pouls.sansLivreur > 0) return { n: pouls.sansLivreur, urgent: true };
    if (vers === '/echecs' && pouls.echecs > 0) return { n: pouls.echecs, urgent: true };
    if (vers === '/dossiers' && pouls.dossiers > 0) return { n: pouls.dossiers };
    if (vers === '/reclamations' && pouls.reclamations > 0) return { n: pouls.reclamations };
    return null;
  }

  const totalUrgences = pouls.sansLivreur + pouls.echecs + pouls.dossiers + pouls.reclamations;

  return (
    <div className={`app ${compact ? 'app-compacte' : ''}`}>
      <aside className={`sidebar studio-rail ${compact ? 'rail-reduit' : ''}`}>
        {/* En-tete Marque & bouton de reduction */}
        <div className="rail-entete">
          <div className="marque">
            <span className="logo">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 17l5-10 4 7 3-4 4 7" />
              </svg>
            </span>
            {!compact && (
              <div className="marque-texte">
                <strong>FleetPulse</strong>
                <small>Control Studio</small>
              </div>
            )}
          </div>
          <button
            type="button"
            className="rail-pli-btn"
            onClick={() => setCompact(v => !v)}
            title={compact ? 'Déplier la barre latérale' : 'Réduire en mode icônes'}
            aria-label={compact ? 'Déplier la barre latérale' : 'Réduire en mode icônes'}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {compact ? <path d="M9 18l6-6-6-6" /> : <path d="M15 18l-6-6 6-6" />}
            </svg>
          </button>
        </div>

        {/* Recherche rapide integree directement dans le rail */}
        <button
          type="button"
          className="rail-recherche"
          onClick={() => { setPaletteOuverte(true); setRequete(''); setIndexActif(0); }}
          title="Recherche rapide (Ctrl+K)"
          aria-label="Recherche rapide (Ctrl+K)"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          {!compact && (
            <>
              <span>Rechercher…</span>
              <kbd>⌘K</kbd>
            </>
          )}
        </button>

        {/* Navigation structuree avec accordeons fluides */}
        <nav aria-label="Navigation principale">
          {GROUPES.map((g) => {
            const liens = g.vers.flatMap(vers => visibles.filter(lien => lien.vers === vers));
            if (liens.length === 0) return null;
            const contientActif = liens.some(l => pathname.startsWith(l.vers));
            const ouvert = !g.pliable || compact || contientActif || !!sectionsOuvertes[g.id];
            const alertesGroupe = liens.reduce((acc, l) => acc + (badgePour(l.vers)?.n ?? 0), 0);

            return (
              <div key={g.id} className={`groupe-nav ${ouvert ? 'ouvert' : 'ferme'}`}>
                {!compact && (
                  g.pliable ? (
                    <button
                      type="button"
                      className="groupe-titre groupe-bascule"
                      onClick={() => setSectionsOuvertes(s => ({ ...s, [g.id]: !ouvert }))}
                      aria-expanded={ouvert}
                    >
                      <span>{g.titre}</span>
                      <span className="groupe-droite">
                        {!ouvert && alertesGroupe > 0 && <b className="groupe-pastille">{alertesGroupe}</b>}
                        {!ouvert && alertesGroupe === 0 && <em className="groupe-compte">{liens.length}</em>}
                        <svg className="chevron-accordeon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </span>
                    </button>
                  ) : (
                    <span className="groupe-titre">{g.titre}</span>
                  )
                )}

                <div className="accordeon-enveloppe">
                  <div className="groupe-liens">
                    {liens.map((lien) => {
                      const badge = badgePour(lien.vers);
                      const estQuartier = lien.vers === '/quartier';
                      return (
                        <NavLink
                          key={lien.vers}
                          to={lien.vers}
                          title={compact ? lien.libelle : undefined}
                          className={({ isActive }) => `rail-lien ${isActive ? 'actif' : ''} ${estQuartier ? 'lien-quartier' : ''}`}
                        >
                          <span className="rail-icone">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={lien.icone} /></svg>
                          </span>
                          {!compact && <span className="nav-libelle">{lien.libelle}</span>}
                          {!compact && lien.enDirect && !badge && <span className="point-live" title="Temps réel" />}
                          {badge && (
                            <span className={`nav-badge ${badge.urgent ? 'urgent' : ''} ${compact ? 'badge-mini' : ''}`} aria-label={`${badge.n} en attente`}>
                              {badge.n}
                            </span>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Carte Profil epuree en pied de rail */}
        <div className="utilisateur">
          <div className="avatar">{profil?.prenom?.[0] ?? '?'}{profil?.nom?.[0] ?? ''}</div>
          {!compact && (
            <div className="utilisateur-infos">
              <strong>{profil?.prenom} {profil?.nom}</strong>
              <small>{profil?.sousRole ?? 'Administrateur'}</small>
            </div>
          )}
          <button className="bouton-icone" onClick={deconnexion} title="Se déconnecter" aria-label="Se déconnecter">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 17l5-5-5-5M20 12H9M12 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7" /></svg>
          </button>
        </div>
      </aside>

      <div className="zone-principale">
        <header className="barre">
          <div className="barre-gauche">
            <span className="barre-fil">
              {groupe ? <><span>{groupe}</span> <i aria-hidden="true">/</i> </> : null}
              <b>{page ?? 'Espace responsable'}</b>
            </span>
            {modeDemo && (
              <span className="pilule-demo" role="status" title="Mode démonstration — codes OTP disponibles dans les logs backend">
                Mode démo
              </span>
            )}
          </div>

          <div className="barre-droite">
            {pouls.sansLivreur > 0 && (
              <NavLink to="/dispatch" className="alerte-pilule danger" title="Commandes prêtes sans livreur">
                <i /> {pouls.sansLivreur} sans livreur
              </NavLink>
            )}
            {pouls.echecs > 0 && (
              <NavLink to="/echecs" className="alerte-pilule danger" title="Échecs en attente de décision">
                <i /> {pouls.echecs} échec{pouls.echecs > 1 ? 's' : ''}
              </NavLink>
            )}
            {pouls.dossiers > 0 && (
              <NavLink to="/dossiers" className="alerte-pilule ambre" title="Candidatures à valider">
                <i /> {pouls.dossiers} dossier{pouls.dossiers > 1 ? 's' : ''}
              </NavLink>
            )}
            {totalUrgences === 0 && (
              <span className="alerte-pilule calme">
                <i /> Flux nominal
              </span>
            )}
            <span className="barre-date">{aujourdhui}</span>
            <span className="barre-pastille">{profil?.sousRole ?? 'Admin'}</span>
          </div>
        </header>

        <main className="contenu">
          <div key={pathname} className="page-entree">
            <FrontierePage key={pathname}><Outlet /></FrontierePage>
          </div>
        </main>
      </div>

      {paletteOuverte && (
        <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) setPaletteOuverte(false); }}>
          <div className="palette-k" role="dialog" aria-modal="true" aria-label="Navigation rapide">
            <div className="palette-k-champ">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={champPalette}
                type="search"
                value={requete}
                onChange={(e) => { setRequete(e.target.value); setIndexActif(0); }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setIndexActif(i => Math.min(resultatsPalette.length - 1, i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setIndexActif(i => Math.max(0, i - 1));
                  } else if (e.key === 'Enter' && resultatsPalette[indexActif]) {
                    e.preventDefault();
                    navigate(resultatsPalette[indexActif].vers);
                    setPaletteOuverte(false);
                  }
                }}
                placeholder="Rechercher un module (ex. Dispatch, Caisse, Quartier, Livreurs…)"
                aria-label="Rechercher un écran"
              />
              <button type="button" className="palette-k-echap" onClick={() => setPaletteOuverte(false)}>Échap</button>
            </div>
            <div className="palette-k-liste">
              {resultatsPalette.length === 0 ? (
                <p className="palette-k-vide">Aucun écran ne correspond à « {requete} ».</p>
              ) : (
                resultatsPalette.map((item, idx) => {
                  const badge = badgePour(item.vers);
                  return (
                    <button
                      key={item.vers}
                      type="button"
                      className={`palette-k-item ${idx === indexActif ? 'actif' : ''}`}
                      onMouseEnter={() => setIndexActif(idx)}
                      onClick={() => { navigate(item.vers); setPaletteOuverte(false); }}
                    >
                      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={item.icone} />
                      </svg>
                      <span>{item.libelle}</span>
                      {badge && <em className={badge.urgent ? 'urgent' : ''}>{badge.n} à traiter</em>}
                      <small>{GROUPES.find(g => g.vers.includes(item.vers))?.titre}</small>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
