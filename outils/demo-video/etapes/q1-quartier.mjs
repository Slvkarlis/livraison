// Vidéo 1 · Livraison de quartier : trois voisines commandent chez Chez Amira, le groupe se remplit, les frais baissent,
// le responsable suit le groupe, le commerce accepte les trois commandes.
// Préalable : node executer.mjs etapes/q-connexions.mjs [repetition]   (STUDIO=studio-reel.html)
import { carton, masquerBandeau, naviguer, pageResponsable, tenir } from './commun.mjs';
import { NOMS_FILM, NOMS_REPET } from './q-connexions.mjs';

const scene = (s, o) => s.eval(`studio.scene(${JSON.stringify({ fondu: true, num: 'Livraison de quartier', ...o })})`);
/** Fait défiler doucement jusqu'à un texte (dans un téléphone). */
const montrer = (s, a, texte, bloc = 'center') => s.evalDans(a, `(() => { const t = ${JSON.stringify(texte)};
  const el = [...document.querySelectorAll('body *')].filter((e) => e.children.length < 3 && (e.innerText || '').trim().startsWith(t) && e.getBoundingClientRect().height > 0).pop();
  if (el) el.scrollIntoView({ block: '${bloc}', behavior: 'smooth' }); return !!el; })()`);

/** Une voisine commande en livraison de quartier ; depuis le bandeau « Quartier ouvert » si un groupe existe déjà. */
async function commander(s, a, articles, { bandeau, legendePanier }) {
  if (bandeau) {
    await s.enCoulisse(() => s.attendre(async () => !!(await s.position(a, 'css:[aria-label^="Livraison de quartier ouverte"]')), 'bandeau quartier', 30000));
    await tenir(1800);
    await s.clic(a, 'css:[aria-label^="Livraison de quartier ouverte"]');
  } else await s.clic(a, 'Chez Amira, Restaurant');
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position(a, 'Ajouter ' + articles[0], { exact: true })), 'menu', 15000));
  await tenir(1200);
  for (const art of articles) { await s.clic(a, 'Ajouter ' + art, { exact: true }); await tenir(700); }
  await s.clic(a, 'Voir le panier'); await tenir(1400);
  // Depuis l'invitation, la livraison de quartier est déjà cochée : la voisine n'a rien à choisir
  if (!bandeau) { await s.clic(a, 'Livraison de quartier', { exact: true }); await tenir(1400); }
  else { await montrer(s, a, 'Mode de livraison', 'start'); await tenir(2200); }
  await s.enCoulisse(() => tenir(1500)); // devis recalculé
  await montrer(s, a, 'Récapitulatif'); await tenir(600);
  await s.legende(legendePanier.texte, a);
  await tenir(2600);
  await s.clic(a, 'css:[aria-label^="Commander, total"]');
  await s.enCoulisse(() => s.attendreTexte(a, 'Livraison de quartier choisie', 15000));
  await tenir(800);
  await montrer(s, a, 'Livraison de quartier choisie');
}

export default async (s, o, args = []) => {
  const N = args[0] === 'repetition' ? NOMS_REPET : NOMS_FILM;
  const [h, d, as] = [N.client, N.client2, N.client3];
  await s.scene({ num: 'Livraison de quartier', titre: 'Trois voisines, un seul trajet', acteurs: ['client', 'client2'], actif: 'client', noms: N });
  for (const a of ['client', 'client2', 'client3', 'partenaire']) { await naviguer(s, a, a === 'partenaire' ? '/partenaire' : '/'); await masquerBandeau(s, a); }
  await s.scene({ acteurs: ['client', 'client2'], actif: 'client' });
  await s.legende(`${h} ouvre Chez Amira, un restaurant de son quartier`, 'client');
  await s.attendre(async () => !!(await s.position('client', 'Chez Amira, Restaurant')), 'accueil client', 15000);

  await s.demarrer('q1-quartier');
  await carton(s, { numero: 'Livraison de quartier', titre: 'Trois voisines, un seul trajet', sousTitre: 'Même commerce, même quartier : les frais de livraison baissent pour chacune',
    etapes: [{ acteur: 'client', texte: `${h} choisit « Livraison de quartier » : un groupe s’ouvre 8 minutes` },
      { acteur: 'client2', texte: `${d} voit le groupe ouvert et le rejoint : −40 % sur la livraison` },
      { acteur: 'client3', texte: `${as} complète le groupe : livraison offerte, −50 % pour les autres` },
      { acteur: 'responsable', texte: 'Le responsable suit le groupe en direct sur la carte' },
      { acteur: 'partenaire', texte: 'Chez Amira reçoit et accepte les trois commandes' }] }, 4600);

  // 1. Hana ouvre le groupe
  await commander(s, 'client', ['Couscous poulet'], { legendePanier: { texte: `${h} choisit la livraison de quartier : frais normaux tant qu’elle est seule` } });
  await s.legende('Commande envoyée : un groupe de quartier est ouvert pour 8 minutes', 'client');
  await tenir(2600);

  // 2. Dorra rejoint le groupe
  await s.legende(`Chez ${d}, à 100 m : une invitation « Quartier ouvert » apparaît, un clic suffit`, 'client2');
  await commander(s, 'client2', ["Brik à l'œuf", 'Couscous agneau'], { bandeau: true, legendePanier: { texte: `Quartier déjà choisi via l’invitation : livraison −40 % (2,700 DT au lieu de 4,500)` } });
  await s.legende(`${d} est dans le groupe : « Livraison prévue avec 1 voisin »`, 'client2');
  await tenir(2400);

  // 3. Le responsable voit le groupe ouvert, Asma le complète
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['client3', 'responsable'], actif: 'responsable' });
    await pageResponsable(s, '/quartier', 'Mutualisation des commandes');
    await s.attendre(() => s.evalDans('responsable', `(() => { const h = [...document.querySelectorAll('h2')].find((x) => x.textContent.includes('Groupes de voisins')); if (h) h.scrollIntoView({ block: 'center' }); return !!h; })()`), 'tableau des groupes', 20000);
    await tenir(800);
  });
  await s.legende('Back-office : le groupe est ouvert, 2 participants sur 3, fenêtre en cours', 'responsable');
  await tenir(3400);
  await s.legende(`${as} touche l’invitation : Chez Amira s’ouvre, quartier déjà choisi`, 'client3');
  await commander(s, 'client3', ['Couscous poulet'], { bandeau: true, legendePanier: { texte: `${as} complète le groupe : livraison offerte, −50 % pour ${h} et ${d}` } });
  await s.legende(`Groupe complet : « Livraison prévue avec 2 voisins »`, 'client3');
  await tenir(2200);
  await s.eval('studio.actif("responsable")');
  await s.enCoulisse(async () => {
    await s.charger('responsable', '/quartier'); await s.attendreTexte('responsable', 'Mutualisation des commandes', 20000); await tenir(1200);
    await masquerBandeau(s, 'responsable');
    await s.attendre(() => s.evalDans('responsable', `(() => { const h = [...document.querySelectorAll('h2')].find((x) => x.textContent.includes('Groupes de voisins')); if (h) h.scrollIntoView({ block: 'center' }); return !!h; })()`), 'tableau des groupes', 20000);
    await tenir(600);
  });
  await s.legende('Le groupe passe à « Validé » 3/3 : un seul lot de livraison est créé', 'responsable');
  await tenir(3800);

  // 4. Le commerce accepte les trois commandes ; Hana voit sa remise
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['client', 'partenaire'], actif: 'partenaire' });
    await s.clic('partenaire', 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 2500 }).catch(() => {});
  });
  await s.legende('Chez Amira reçoit les trois commandes du groupe', 'partenaire');
  await tenir(1800);
  for (let i = 0; i < 3; i++) {
    await s.clic('partenaire', '10 min', { exact: true }); await tenir(500);
    await s.clic('partenaire', 'Accepter · 10 min');
    await s.enCoulisse(() => tenir(1800));
    if (i === 0) await s.legende('Amira accepte chaque commande : 10 minutes de préparation', 'partenaire');
    await tenir(500);
  }
  await s.enCoulisse(async () => { await s.evalDans('client', 'window.scrollTo(0, 0)'); await tenir(1500); await montrer(s, 'client', 'Livraison de quartier choisie'); await tenir(500); });
  await s.legende(`${h} est prévenue : commande acceptée, livraison à 2,250 DT au lieu de 4,500`, 'client');
  await tenir(3800);
  return s.arreter();
};
