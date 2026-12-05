// Étape 8 · Finance : le coursier voit sa caisse, le responsable enregistre le dépôt et génère le reçu.
import { carton, marquerBouton, masquerBandeau, naviguer, pageResponsable, tenir } from './commun.mjs';

export default async (s) => {
  await s.scene({ num: 'Étape 8 · Finance', titre: 'Cash du coursier, dépôt et reçu', acteurs: ['coursier', 'responsable'], actif: 'coursier' });
  await naviguer(s, 'coursier', '/');
  await s.attendreTexte('coursier', 'Bonjour Karim', 15000);
  await masquerBandeau(s, 'coursier');
  await pageResponsable(s, '/finance', 'Cash des livreurs');
  await s.attendreTexte('responsable', 'Karim Bouaziz', 15000);
  await marquerBouton(s, 'responsable', 'Karim Bouaziz', 'depot-karim');

  await s.demarrer('08-finance');
  await carton(s, { numero: 'Étape 8 · Finance', titre: 'Cash du coursier, dépôt et reçu', sousTitre: 'Chaque dinar encaissé est suivi jusqu’au dépôt',
    etapes: [{ acteur: 'coursier', texte: 'Karim consulte le cash qu’il détient' }, { acteur: 'responsable', texte: 'Il dépose en agence : reçu généré, commandes rapprochées' }] });

  await s.legende('Karim ouvre sa caisse : le cash encaissé à déposer', 'coursier');
  await s.clic('coursier', 'Caisse', { exact: true });
  await tenir(3200);

  await s.legende('En agence, le responsable retrouve le solde de Karim', 'responsable');
  await tenir(1800);
  await s.clic('responsable', 'depot-karim', { exact: true }); await tenir(1600);
  await s.legende('Dépôt intégral : le reçu est généré et les commandes rapprochées', 'responsable');
  await s.clic('responsable', 'Enregistrer et générer le reçu', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('responsable', 'Reçu ', 15000));
  await tenir(2400);

  await s.legende('Côté coursier, la caisse est remise à zéro', 'coursier');
  await s.enCoulisse(async () => {
    await naviguer(s, 'coursier', '/');
    await s.attendreTexte('coursier', 'Bonjour Karim', 15000);
  });
  await s.clic('coursier', 'Caisse', { exact: true });
  await tenir(3000);
  return s.arreter();
};
