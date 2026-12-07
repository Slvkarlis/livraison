// Étape 2 · Catalogue et commande : le client commande chez Chez Amira, le commerce la reçoit en direct.
import { carton, masquerBandeau, naviguer, tenir } from './commun.mjs';
export default async (s) => {
  await s.scene({ num: 'Étape 2 · Commande', titre: 'De la vitrine au panier', acteurs: ['client', 'partenaire'], actif: 'client' });
  await s.legende('Hana choisit un commerce près de chez elle', 'client');
  for (const a of ['client', 'partenaire']) await masquerBandeau(s, a);
  // Client sur l'accueil (retour éventuel depuis une commande)
  await naviguer(s, 'client', '/');
  await naviguer(s, 'partenaire', '/partenaire');
  await s.attendre(async () => !!(await s.position('client', 'Chez Amira, Restaurant')), 'accueil client', 15000);
  await s.demarrer('02-commande');
  await carton(s, { numero: 'Étape 2 · Catalogue et commande', titre: 'De la vitrine au panier', sousTitre: 'Frais calculés par zone, paiement en espèces à la livraison',
    etapes: [{ acteur: 'client', texte: 'Hana ouvre Chez Amira et remplit son panier' }, { acteur: 'client', texte: 'Elle commande, paiement à la livraison' }, { acteur: 'partenaire', texte: 'La commande arrive en direct chez Amira' }] });
  await s.clic('client', 'Chez Amira, Restaurant', {}); await tenir(1500);
  await s.legende('Deux articles au panier', 'client');
  await s.clic('client', 'Ajouter Couscous poulet', { exact: true }); await tenir(900);
  await s.clic('client', 'Ajouter Citronnade', { exact: true }); await tenir(1100);
  await s.clic('client', 'Voir le panier'); await tenir(1300);
  await s.legende('Frais de la zone : 4,500 DT · espèces à la livraison', 'client');
  await tenir(1600);
  await s.clic('client', 'css:[aria-label^="Commander, total"]');
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Nouvelle commande', 20000));
  await s.legende('Commande envoyée : Amira la reçoit en temps réel', 'partenaire');
  await tenir(2800);
  return s.arreter();
};
