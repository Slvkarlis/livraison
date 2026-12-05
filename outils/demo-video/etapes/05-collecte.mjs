// Étape 5 · Collecte : Karim saisit le code imprimé sur l'étiquette et glisse « colis récupéré ».
import { carton, tenir } from './commun.mjs';
export default async (s) => {
  await s.scene({ num: 'Étape 5 · Collecte', titre: 'Le coursier récupère le colis', acteurs: ['coursier', 'partenaire'], actif: 'coursier' });
  await s.legende('Karim ouvre sa mission', 'coursier');
  const code = (await s.texte('partenaire')).match(/CODE DE REMISE AU LIVREUR\s+([A-Z0-9]{6})/)?.[1];
  if (!code) throw new Error('code de collecte introuvable chez le partenaire');
  await s.demarrer('05-collecte');
  await carton(s, { numero: 'Étape 5 · Collecte', titre: 'Le coursier récupère le colis', sousTitre: 'Code ou QR vérifié par le serveur',
    etapes: [{ acteur: 'coursier', texte: 'Karim ouvre sa mission vers le commerce' }, { acteur: 'partenaire', texte: 'L’étiquette du colis porte le code de collecte' }, { acteur: 'coursier', texte: 'Il saisit le code et confirme la collecte' }] });
  await s.clic('coursier', 'css:[aria-label^="Mission FP-"]');
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Récupérer la commande', 15000));
  await tenir(1500);
  await s.legende(`Le commerce affiche le code de collecte : ${code}`, 'partenaire');
  await tenir(2000);
  await s.legende('Karim saisit le code imprimé sous le QR', 'coursier');
  await s.clic('coursier', 'Saisir le code imprimé manuellement', { exact: true }); await tenir(800);
  await s.saisir('coursier', 'Code imprimé sous le QR', code, { lent: 140 }); await tenir(900);
  await s.legende('Il glisse « colis récupéré » : contrôle par le serveur', 'coursier');
  await s.glisser('coursier', 'Glisser : colis récupéré', 340);
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Récupérée par Karim', 15000));
  await tenir(800);
  await s.legende('Le commerce voit « Récupérée par Karim » en direct', 'partenaire');
  await tenir(2600);
  return s.arreter();
};
