// Étape 3 · Préparation : le commerce accepte (10 min), prépare, puis déclare la commande prête.
import { carton, tenir } from './commun.mjs';
export default async (s) => {
  await s.scene({ num: 'Étape 3 · Préparation', titre: 'Le commerce accepte et prépare', acteurs: ['partenaire', 'client'], actif: 'partenaire' });
  await s.legende('Amira choisit le temps de préparation', 'partenaire');
  await s.clic('partenaire', 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 3000 }).catch(() => {});
  await s.demarrer('03-preparation');
  await carton(s, { numero: 'Étape 3 · Préparation', titre: 'Le commerce accepte et prépare', sousTitre: 'Chaque changement de statut est poussé au client',
    etapes: [{ acteur: 'partenaire', texte: 'Amira accepte avec 10 minutes de préparation' }, { acteur: 'partenaire', texte: 'Elle lance la cuisine puis glisse « commande prête »' }, { acteur: 'client', texte: 'Hana suit chaque étape en direct' }] });
  await s.clic('partenaire', '10 min', { exact: true }); await tenir(800);
  await s.legende('Accepter · préparation annoncée : 10 minutes', 'partenaire');
  await s.clic('partenaire', 'Accepter · 10 min');
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position('partenaire', 'En cuisine, 1', { exact: true })), 'compteur en cuisine', 15000));
  await tenir(1200);
  await s.clic('partenaire', 'En cuisine, 1', { exact: true });
  await s.enCoulisse(async () => {
    for (let i = 0; i < 4; i++) {
      if (await s.position('partenaire', 'css:[aria-label$=", Acceptée"]')) return;
      await tenir(1500); await s.clic('partenaire', 'En cuisine, 1', { exact: true }).catch(() => {});
    }
  });
  await tenir(700);
  await s.clic('partenaire', 'css:[aria-label$=", Acceptée"]');
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Commencer la préparation', 15000));
  await tenir(900);
  await s.legende('La préparation commence en cuisine', 'partenaire');
  await s.clic('partenaire', 'Commencer la préparation', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position('partenaire', 'Commande prête', { exact: true })), 'bouton prête', 15000));
  await tenir(1300);
  await s.legende('Colis emballé : Amira glisse « commande prête »', 'partenaire');
  await s.clic('partenaire', 'Commande prête', { exact: true }); await tenir(900);
  await s.glisser('partenaire', 'Glisser : commande prête', 360);
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'CODE DE REMISE AU LIVREUR', 15000));
  await tenir(1200);
  await s.legende('Prête : le code de collecte s’affiche, Hana est prévenue', 'client');
  await tenir(2600);
  return s.arreter();
};
