import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CarteVille3D } from '../composants/CarteVille3D';
import { Chiffre, FriseEtapes, FriseTrajet, Pastille } from '../composants/luxe';
import './Vitrine.css';

/* Page d'accueil publique (avant connexion) : présente FleetPulse aux clients, commerçants, livreurs et recrues.
   Références : récit en sections pleine largeur et chiffres géants (pages produit Apple), sol sombre et lueurs
   (Linear), un parcours par public (« Commander / Devenir partenaire / Livrer » d'Uber et Wolt), carte vivante
   en tête (Serve Robotics, site du jour Awwwards 2026). Les chiffres viennent de l'historique SIMULÉ de 120 jours
   (outils/donnees) : ils sont présentés comme tels. */

const CONTACT = 'contact@fleetpulse.tn';
const RECRUTEMENT = 'recrutement@fleetpulse.tn';

const ZONES = ['Tunis Centre – Lafayette', 'Ennasr – El Menzah', 'Les Berges du Lac', 'La Marsa'];
const CATEGORIES = ['Restaurants', 'Boulangeries', 'Épiceries', 'Pharmacies'];

const reduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fait apparaître ses enfants au défilement (une seule fois). */
function Apparition({ children, className = '', delai = 0, as: Balise = 'div' }: {
  children: ReactNode; className?: string; delai?: number; as?: 'div' | 'section' | 'article' | 'li';
}) {
  const ref = useRef<HTMLElement>(null);
  const [vu, setVu] = useState(false);
  const [fini, setFini] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduit() || !('IntersectionObserver' in window)) { setVu(true); return; }
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVu(true); obs.disconnect(); } }, { threshold: 0.18 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return <Balise ref={ref as never} className={`vt-app ${vu ? 'vu' : ''} ${className}`} style={{ transitionDelay: fini ? '0ms' : `${delai}ms` }}
    onTransitionEnd={e => { if (e.target === e.currentTarget && vu) setFini(true); }}>{children}</Balise>;
}

/** Nombre animé seulement une fois visible. */
function ChiffreVisible({ valeur, format }: { valeur: number; format?: (v: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [actif, setActif] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) { setActif(true); return; }
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setActif(true); obs.disconnect(); } }, { threshold: 0.5 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return <span ref={ref}>{actif ? <Chiffre valeur={valeur} format={format} /> : format ? format(0) : '0'}</span>;
}

const Icone = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const I = {
  sac: 'M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 0 1 6 0v2',
  boutique: 'M4 10l1.5-5h13L20 10M4 10v9h16v-9M4 10c0 1.7 1.3 3 3 3s3-1.3 3-3m0 0c0 1.7 1.3 3 3 3s3-1.3 3-3m0 0c0 1.7 1.3 3 3 3s2-1 2-3M10 19v-4h4v4',
  scooter: 'M3 7h11v8H3zM14 10h4l3 3v2h-7M7 17a1.6 1.6 0 1 0 0 .01M17 17a1.6 1.6 0 1 0 0 .01',
  cible: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  bouclier: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4',
  graphe: 'M4 19h16M7 16V10M12 16V6M17 16v-4',
  pluie: 'M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 1.5A3.5 3.5 0 0 1 17.5 15M8 18l-1 2M12 18l-1 2M16 18l-1 2',
  horloge: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  courrier: 'M4 6h16v12H4zM4 7l8 6 8-6',
  epingle: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
};

const Logo = () => (
  <span className="logo"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 17l5-10 4 7 3-4 4 7" /></svg></span>
);

/** Téléphone dessiné en CSS : écran de suivi d'une commande. */
function Telephone({ titre, children, ton = 'nuit' }: { titre: string; children: ReactNode; ton?: 'nuit' | 'clair' }) {
  return (
    <div className="vt-tel" data-ton={ton} aria-hidden="true">
      <i className="vt-tel-encoche" />
      <div className="vt-tel-ecran">
        <div className="vt-tel-barre"><span>19:41</span><span>●●● 5G</span></div>
        <strong className="vt-tel-titre">{titre}</strong>
        {children}
      </div>
    </div>
  );
}

const NAV = [['service', 'Le service'], ['partenaires', 'Partenaires'], ['livreurs', 'Livreurs'], ['applications', 'Applications'], ['a-propos', 'À propos'], ['contact', 'Contact']] as const;

export default function Vitrine() {
  const [defile, setDefile] = useState(false);
  const [menu, setMenu] = useState(false);
  const [envoye, setEnvoye] = useState(false);

  useEffect(() => {
    const surDefilement = () => setDefile(window.scrollY > 24);
    surDefilement();
    window.addEventListener('scroll', surDefilement, { passive: true });
    document.title = 'FleetPulse — Livraison urbaine à Tunis';
    return () => { window.removeEventListener('scroll', surDefilement); document.title = 'FleetPulse — Responsable'; };
  }, []);

  /** Formulaire de contact : ouvre la messagerie de l'internaute (aucun envoi par le site). */
  function contacter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const sujet = `[${f.get('profil')}] ${f.get('nom')}`;
    const corps = `${f.get('message')}\n\n${f.get('nom')} · ${f.get('email')}`;
    window.location.href = `mailto:${CONTACT}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
    setEnvoye(true);
  }

  return (
    <div className="vt">
      <a className="vt-saut" href="#contenu">Aller au contenu</a>

      {/* ---------- navigation ---------- */}
      <header className={`vt-nav ${defile ? 'defile' : ''} ${menu ? 'ouvert' : ''}`}>
        <a className="vt-marque" href="#haut" onClick={() => setMenu(false)}><Logo /><strong>FleetPulse</strong></a>
        <nav aria-label="Sections">
          {NAV.map(([id, libelle]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{libelle}</a>)}
          <Link className="vt-nav-espace" to="/connexion">Espace responsable →</Link>
        </nav>
        <div className="vt-nav-actions">
          <Link className="vt-lien-espace" to="/connexion">Espace responsable</Link>
          <a className="bouton plein" href="#applications">Télécharger <span className="fleche" aria-hidden="true">→</span></a>
          <button type="button" className="vt-burger" aria-label={menu ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={menu} onClick={() => setMenu(m => !m)}><i /><i /></button>
        </div>
      </header>

      <main id="contenu">
        {/* ---------- héros ---------- */}
        <section className="vt-heros" id="haut">
          <CarteVille3D />
          <div className="vt-halo" aria-hidden="true" />
          <div className="vt-heros-texte">
            <Pastille ton="verre" pulse>Livraison urbaine · Grand Tunis</Pastille>
            <h1>La ville livrée,<br /><em>à l’heure dite.</em></h1>
            <p>Repas, courses, pharmacie : FleetPulse relie les commerces du quartier à votre porte, avec une heure d’arrivée
              calculée pour chaque commande et un suivi en direct, de la cuisine au palier.</p>
            <div className="vt-heros-cta">
              <a className="bouton plein vt-grand" href="#applications">Commander maintenant <span className="fleche" aria-hidden="true">→</span></a>
              <a className="bouton vt-verre vt-grand" href="#partenaires">Devenir partenaire</a>
            </div>
            <ul className="vt-heros-preuves">
              <li><Icone d={I.horloge} />Heure d’arrivée promise</li>
              <li><Icone d={I.cible} />Suivi GPS en direct</li>
              <li><Icone d={I.bouclier} />Paiement à la livraison</li>
            </ul>
          </div>

          <div className="vt-heros-scene">
            <Telephone titre="Votre commande arrive">
              <div className="vt-tel-carte">
                <span className="vt-tel-plat">Le Bistrot du Lac</span>
                <small>2 articles · 34,500 DT</small>
              </div>
              <FriseTrajet depart="19:31" arrivee="19:47" duree="16 min" de="Commerce" vers="Vous" distance="3,2 km" progression={0.62} />
              <FriseEtapes etapes={[
                { titre: 'Commande acceptée', detail: '19:31', etat: 'fait' },
                { titre: 'Préparée', detail: '19:38', etat: 'fait' },
                { titre: 'En route', detail: 'Karim · scooter', etat: 'encours' },
                { titre: 'Livrée', etat: 'avenir' },
              ]} />
            </Telephone>
            <div className="vt-flottant vt-flottant-a"><Pastille ton="succes">À l’heure</Pastille><small>Arrivée prévue 19:47</small></div>
            <div className="vt-flottant vt-flottant-b"><strong>4 quartiers</strong><small>couverts aujourd’hui</small></div>
          </div>

          <a className="vt-defiler" href="#service" aria-label="Découvrir le service"><i /></a>
        </section>

        {/* ---------- bandeau des quartiers ---------- */}
        <div className="vt-bandeau" aria-label="Quartiers et commerces desservis">
          <div className="vt-bandeau-piste">
            {[0, 1].map(k => (
              <div key={k} aria-hidden={k === 1 || undefined}>
                {[...ZONES, ...CATEGORIES].map(t => <span key={t}>{t}<i>✦</i></span>)}
              </div>
            ))}
          </div>
        </div>

        {/* ---------- trois publics ---------- */}
        <section className="vt-section" id="service">
          <Apparition className="vt-entete">
            <span className="vt-sur">Une plateforme, trois métiers</span>
            <h2>Chacun son application,<br /><em>une seule ville en mouvement.</em></h2>
          </Apparition>
          <div className="vt-publics">
            {[
              { ic: I.sac, titre: 'Clients', texte: 'Commandez chez les commerces de votre quartier, voyez l’heure d’arrivée avant de payer et suivez le livreur sur la carte.', lien: '#applications', cta: 'Télécharger l’app' },
              { ic: I.boutique, titre: 'Commerçants', texte: 'Recevez les commandes sur votre téléphone, annoncez le temps de préparation et suivez vos ventes semaine après semaine.', lien: '#partenaires', cta: 'Devenir partenaire' },
              { ic: I.scooter, titre: 'Livreurs', texte: 'Des missions regroupées par quartier, un itinéraire clair et vos actions enregistrées même quand le réseau coupe.', lien: '#livreurs', cta: 'Livrer avec nous' },
            ].map((p, i) => (
              <Apparition as="article" key={p.titre} className="vt-public" delai={i * 110}>
                <span className="vt-pastille-icone"><Icone d={p.ic} /></span>
                <h3>{p.titre}</h3>
                <p>{p.texte}</p>
                <a href={p.lien}>{p.cta} <span aria-hidden="true">→</span></a>
              </Apparition>
            ))}
          </div>
        </section>

        {/* ---------- comment ça marche ---------- */}
        <section className="vt-section vt-nuit">
          <div className="vt-etapes">
            <Apparition className="vt-entete">
              <span className="vt-sur">Comment ça marche</span>
              <h2>Trois gestes,<br /><em>une promesse tenue.</em></h2>
              <p>Derrière chaque commande, FleetPulse choisit le livreur, regroupe les trajets d’un même quartier et
                ajuste l’heure promise selon la préparation, la distance et la pluie.</p>
            </Apparition>
            <ol className="vt-pas">
              {[
                ['01', 'Vous commandez', 'Le panier affiche l’heure d’arrivée et les frais du quartier avant validation.'],
                ['02', 'Le commerce prépare', 'Le commerçant annonce son temps de préparation ; le livreur part au bon moment.'],
                ['03', 'On vous livre', 'Suivi en direct, code de remise, et un historique clair dans l’application.'],
              ].map(([n, t, d], i) => (
                <Apparition as="li" key={n} delai={i * 120}><b>{n}</b><div><strong>{t}</strong><p>{d}</p></div></Apparition>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------- chiffres (simulés) ---------- */}
        <section className="vt-section vt-chiffres-section">
          <Apparition className="vt-entete vt-centre">
            <span className="vt-sur">Le moteur</span>
            <h2>Une heure d’arrivée <em>qui se mérite.</em></h2>
          </Apparition>
          <div className="vt-chiffres">
            <Apparition as="article" className="vt-chiffre">
              <strong><ChiffreVisible valeur={3.59} format={v => v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} /><small> min</small></strong>
              <span>d’écart moyen sur l’heure d’arrivée, contre 7,4 min avec la règle fixe</span>
            </Apparition>
            <Apparition as="article" className="vt-chiffre" delai={110}>
              <strong><ChiffreVisible valeur={78.9} format={v => v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} /><small> %</small></strong>
              <span>des commandes livrées dans l’heure promise au client</span>
            </Apparition>
            <Apparition as="article" className="vt-chiffre" delai={220}>
              <strong><ChiffreVisible valeur={120} /><small> jours</small></strong>
              <span>d’activité rejoués pour entraîner les modèles de prévision</span>
            </Apparition>
            <Apparition as="article" className="vt-chiffre" delai={330}>
              <strong><ChiffreVisible valeur={4} /><small> quartiers</small></strong>
              <span>du Grand Tunis couverts, de Lafayette à La Marsa</span>
            </Apparition>
          </div>
          <p className="vt-note"><Icone d={I.graphe} /><span>Chiffres mesurés sur un historique <b>simulé</b> de 120 jours (jeu de démonstration), pas sur une activité réelle.</span></p>
        </section>

        {/* ---------- partenaires ---------- */}
        <section className="vt-section vt-partage" id="partenaires">
          <Apparition className="vt-partage-texte">
            <span className="vt-sur">Commerçants</span>
            <h2>Votre boutique,<br /><em>dans toutes les poches du quartier.</em></h2>
            <p>Restaurants, boulangeries, épiceries, pharmacies : rejoignez FleetPulse et laissez-nous la course.
              Vous gardez la main sur votre carte, vos horaires et votre temps de préparation.</p>
            <ul className="vt-liste">
              <li><Icone d={I.graphe} />Vos ventes par jour et par semaine, sans tableur</li>
              <li><Icone d={I.horloge} />Le livreur arrive quand le plat est prêt</li>
              <li><Icone d={I.pluie} />Des prévisions de demande, même les jours de pluie</li>
            </ul>
            <div className="vt-cta-ligne">
              <a className="bouton plein" href="#applications">Créer mon dossier dans l’app <span className="fleche" aria-hidden="true">→</span></a>
              <a className="bouton secondaire" href="#contact">Parler à l’équipe</a>
            </div>
          </Apparition>
          <Apparition className="vt-partage-visuel" delai={150}>
            <div className="vt-carte-ventes">
              <div className="vt-cv-haut"><span>Ventes de la semaine</span><Pastille ton="succes">+12 %</Pastille></div>
              <strong className="vt-cv-total">4 286,500 <small>DT</small></strong>
              <div className="vt-barres" aria-hidden="true">
                {[46, 58, 52, 70, 64, 92, 80].map((h, i) => <i key={i} style={{ ['--h' as string]: `${h}%`, animationDelay: `${i * 70}ms` }} />)}
              </div>
              <div className="vt-cv-jours" aria-hidden="true">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => <span key={i}>{j}</span>)}</div>
              <small className="vt-cv-note">Illustration</small>
            </div>
            <ol className="vt-parcours">
              <li><b>1</b>Dossier dans l’app FleetPulse</li>
              <li><b>2</b>Vérification par notre équipe</li>
              <li><b>3</b>Premières commandes</li>
            </ol>
          </Apparition>
        </section>

        {/* ---------- livreurs et recrutement ---------- */}
        <section className="vt-section vt-nuit" id="livreurs">
          <div className="vt-partage vt-inverse">
            <Apparition className="vt-partage-visuel">
              <Telephone titre="Mission du soir">
                <div className="vt-mission-tete"><span>Lot · Les Berges du Lac</span><strong>3 remises</strong><small>≈ 42 min · 7,8 km</small></div>
                <div className="vt-mission"><span>1</span><div><strong>Lac Burger Co</strong><small>Collecte · 19:05</small></div></div>
                <div className="vt-mission"><span>2</span><div><strong>Healthy Bowl Lac</strong><small>Collecte · 19:12</small></div></div>
                <div className="vt-mission"><span>3</span><div><strong>Remises aux clients</strong><small>Lac 1 · Lac 2 · 19:20 – 19:45</small></div></div>
                <div className="vt-tel-bouton">Démarrer la tournée</div>
              </Telephone>
            </Apparition>
            <Apparition className="vt-partage-texte" delai={150}>
              <span className="vt-sur">On recrute</span>
              <h2>Roulez pour votre quartier,<br /><em>à votre rythme.</em></h2>
              <p>Les missions sont regroupées par quartier pour moins de kilomètres à vide. L’application garde vos
                remises et vos encaissements même hors connexion, puis les envoie dès que le réseau revient.</p>
              <ul className="vt-liste">
                <li><Icone d={I.scooter} />Vélo, scooter ou voiture : vous déclarez votre véhicule</li>
                <li><Icone d={I.epingle} />Des zones proches de chez vous</li>
                <li><Icone d={I.bouclier} />Dossier vérifié, puis activation du compte</li>
              </ul>
              <div className="vt-cta-ligne">
                <a className="bouton plein" href="#applications">Postuler dans l’app Livreur <span className="fleche" aria-hidden="true">→</span></a>
                <a className="bouton vt-verre" href={`mailto:${RECRUTEMENT}?subject=${encodeURIComponent('Candidature spontanée')}`}>Postes au siège</a>
              </div>
            </Apparition>
          </div>
        </section>

        {/* ---------- applications ---------- */}
        <section className="vt-section" id="applications">
          <Apparition className="vt-entete vt-centre">
            <span className="vt-sur">Nos applications</span>
            <h2>Trois applications,<br /><em>un même réseau.</em></h2>
          </Apparition>
          <div className="vt-apps">
            {[
              { ic: I.sac, nom: 'FleetPulse', pour: 'Clients', texte: 'Commander, payer à la livraison, suivre en direct.' },
              { ic: I.boutique, nom: 'FleetPulse Partenaire', pour: 'Commerçants', texte: 'Commandes, catalogue, horaires et ventes.' },
              { ic: I.scooter, nom: 'FleetPulse Livreur', pour: 'Livreurs', texte: 'Missions, itinéraire, remises même hors ligne.' },
            ].map((a, i) => (
              <Apparition as="article" key={a.nom} className="vt-app-carte" delai={i * 110}>
                <span className="vt-app-icone"><Icone d={a.ic} /></span>
                <small>{a.pour}</small>
                <h3>{a.nom}</h3>
                <p>{a.texte}</p>
                <div className="vt-stores">
                  <span className="vt-store"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.9-.9-3.1-.8-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.1.8 1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.7 1.3-2.7-.1 0-2.7-1-2.7-4.1zM14.1 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.6 2.8-1.3z" /></svg><span><small>Bientôt sur</small>App Store</span></span>
                  <span className="vt-store"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M4 3.3v17.4c0 .4.4.6.7.4l9.6-9.1L4.7 2.9c-.3-.2-.7 0-.7.4zM15.8 10.6 6.6 2.4l11 6.2-1.8 2zM15.8 13.4l1.8 2-11 6.2 9.2-8.2zM18.7 9.3l2.2 1.3c.6.4.6 1.2 0 1.6l-2.2 1.3-2-2.1 2-2.1z" /></svg><span><small>Bientôt sur</small>Google Play</span></span>
                </div>
              </Apparition>
            ))}
          </div>
          <p className="vt-note vt-centre"><Icone d={I.cible} /><span>En démonstration, les applications s’ouvrent dans Expo Go en scannant le QR code affiché au lancement.</span></p>
        </section>

        {/* ---------- à propos ---------- */}
        <section className="vt-section vt-propos" id="a-propos">
          <Apparition className="vt-propos-titre">
            <span className="vt-sur">À propos</span>
            <h2>Né à Tunis, <em>pensé pour ses rues.</em></h2>
          </Apparition>
          <Apparition className="vt-propos-texte" delai={120}>
            <p className="vt-chapo">FleetPulse est une plateforme de livraison urbaine conçue pour le Grand Tunis : ses quartiers, ses
              embouteillages, ses jours de pluie et ses jours fériés.</p>
            <p>Nous croyons qu’une bonne livraison commence par une promesse honnête. C’est pourquoi l’heure annoncée
              au client tient compte du temps de préparation réel du commerce, du trafic de son quartier et de la
              météo, et pourquoi chaque responsable suit les opérations, les livreurs et les finances en direct.</p>
            <div className="vt-valeurs">
              <div><strong>Honnêteté</strong><small>Une heure promise que l’on peut tenir.</small></div>
              <div><strong>Proximité</strong><small>Les commerces du quartier d’abord.</small></div>
              <div><strong>Fiabilité</strong><small>Même quand le réseau coupe.</small></div>
            </div>
          </Apparition>
        </section>

        {/* ---------- contact ---------- */}
        <section className="vt-section vt-contact" id="contact">
          <div className="vt-contact-carte">
            <Apparition className="vt-contact-texte">
              <span className="vt-sur">Contact</span>
              <h2>Parlons de votre <em>quartier.</em></h2>
              <p>Une question, un partenariat, la presse ? Écrivez-nous, nous répondons sous deux jours ouvrés.</p>
              <ul className="vt-coord">
                <li><Icone d={I.courrier} /><a href={`mailto:${CONTACT}`}>{CONTACT}</a></li>
                <li><Icone d={I.epingle} />Tunis, Tunisie</li>
                <li><Icone d={I.horloge} />Du lundi au samedi, 9 h – 18 h</li>
              </ul>
            </Apparition>
            <Apparition delai={120}>
              <form className="vt-form" onSubmit={contacter}>
                <label className="champ"><span>Vous êtes</span>
                  <select name="profil" defaultValue="Client">
                    <option>Client</option><option>Commerçant</option><option>Livreur</option><option>Presse</option><option>Autre</option>
                  </select>
                </label>
                <div className="vt-form-ligne">
                  <label className="champ"><span>Nom</span><input name="nom" required autoComplete="name" /></label>
                  <label className="champ"><span>Email</span><input name="email" type="email" required autoComplete="email" /></label>
                </div>
                <label className="champ"><span>Message</span><textarea name="message" rows={4} required /></label>
                <button className="bouton plein" type="submit">Écrire à l’équipe <span className="fleche" aria-hidden="true">→</span></button>
                <small className="discret" role="status">{envoye ? 'Votre messagerie s’est ouverte avec le message prêt à envoyer.' : 'Le message s’ouvre dans votre messagerie ; rien n’est envoyé par ce site.'}</small>
              </form>
            </Apparition>
          </div>
        </section>
      </main>

      {/* ---------- pied de page ---------- */}
      <footer className="vt-pied">
        <div className="vt-pied-haut">
          <div><a className="vt-marque" href="#haut"><Logo /><strong>FleetPulse</strong></a><p>Livraison urbaine · Grand Tunis</p></div>
          <nav aria-label="Pied de page">
            <div><b>Service</b><a href="#service">Le service</a><a href="#applications">Applications</a><a href="#a-propos">À propos</a></div>
            <div><b>Rejoindre</b><a href="#partenaires">Devenir partenaire</a><a href="#livreurs">Devenir livreur</a><a href={`mailto:${RECRUTEMENT}`}>Recrutement</a></div>
            <div><b>Équipe</b><Link to="/connexion">Espace responsable</Link><a href="#contact">Contact</a></div>
          </nav>
        </div>
        <div className="vt-pied-bas"><span>© {new Date().getFullYear()} FleetPulse</span><span>Chiffres issus de données de démonstration simulées</span></div>
      </footer>
    </div>
  );
}
