// Étape 7 · Avis + réclamation : notes croisées, réclamation du client, décision au back-office.
// À lancer après l'étape 6 (commande livrée, client sur le détail de la commande).
import { carton, marquerBouton, masquerBandeau, pageResponsable, tenir } from './commun.mjs';

const nbEtoiles = (s, a) => s.evalDans(a, `document.querySelectorAll('[aria-label="5 étoiles"]').length`);

export default async (s) => {
  await s.scene({ num: 'Étape 7 · Avis + réclamation', titre: 'Notes croisées et réclamation', acteurs: ['client', 'responsable'], actif: 'client' });
  await pageResponsable(s, '/reclamations', 'Réclamations');
  await s.scene({ num: 'Étape 7 · Avis + réclamation', titre: 'Notes croisées et réclamation', acteurs: ['client', 'coursier'], actif: 'client' });
  await masquerBandeau(s, 'client'); await masquerBandeau(s, 'coursier');
  const commande = (await s.texte('client')).match(/FP-[A-Z0-9]{8}-[A-Z0-9]{3}/)?.[0];
  if (!commande) throw new Error('commande introuvable chez le client');

  await s.demarrer('07-avis');
  await carton(s, { numero: 'Étape 7 · Avis + réclamation', titre: 'Notes croisées et réclamation', sousTitre: 'Chacun note l’autre ; un litige est tranché par la finance',
    etapes: [{ acteur: 'client', texte: 'Hana note le commerce et le coursier' }, { acteur: 'coursier', texte: 'Karim note la cliente' },
      { acteur: 'client', texte: 'Hana signale un article abîmé' }, { acteur: 'responsable', texte: 'Le responsable décide du remboursement' }] });

  await s.legende('Hana note le commerce : 5 étoiles', 'client');
  await s.clic('client', '5 étoiles', { exact: true, index: 0 }); await tenir(700);
  await s.clic('client', 'Enregistrer l’avis (définitif)', { exact: true, index: 0 }); await tenir(1400);
  await s.legende('Puis le coursier : 5 étoiles', 'client');
  const i = (await nbEtoiles(s, 'client')) > 1 ? 1 : 0;
  await s.clic('client', '5 étoiles', { exact: true, index: i }); await tenir(700);
  await s.clic('client', 'Enregistrer l’avis (définitif)', { exact: true, index: i }); await tenir(1400);

  await s.legende('Karim note la cliente à son tour', 'coursier');
  await s.clic('coursier', '5 étoiles', { exact: true }); await tenir(700);
  await s.clic('coursier', 'Enregistrer l’avis (définitif)', { exact: true }); await tenir(1800);

  await s.scene({ num: 'Étape 7 · Avis + réclamation', titre: 'Notes croisées et réclamation', acteurs: ['client', 'responsable'], actif: 'client' });
  await s.legende('Hana signale un problème : la citronnade est arrivée renversée', 'client');
  await s.clic('client', 'Qualité', { exact: true }); await tenir(500);
  await s.saisir('client', 'Décrivez ce qui', 'La citronnade est arrivée renversée dans le sac.', { lent: 35 }); await tenir(500);
  await s.saisir('client', 'Montant demandé', '3', { lent: 140 }); await tenir(700);
  await s.clic('client', 'Envoyer la réclamation', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('client')).includes('Envoyer la réclamation'), 'réclamation envoyée', 15000));
  await tenir(1600);

  await s.legende('Le responsable reçoit la réclamation de Hana', 'responsable');
  await s.enCoulisse(async () => {
    await s.clic('responsable', 'Actualiser', { exact: true }); await s.attendreTexte('responsable', commande, 15000);
    await marquerBouton(s, 'responsable', commande, 'traiter-hana');
  });
  await tenir(1500);
  await s.clic('responsable', 'traiter-hana', { exact: true }); await tenir(1300);
  await s.legende('Remboursement de 3 DT imputé au commerce, avec justification', 'responsable');
  await s.saisir('responsable', 'css:.formulaire textarea', 'Boisson renversée au transport : remboursement accordé.', { lent: 25 }); await tenir(700);
  await s.clic('responsable', 'Valider le remboursement', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('responsable')).includes('Valider le remboursement'), 'décision', 15000));
  await s.legende('Décision enregistrée et tracée au journal d’audit', 'responsable');
  await tenir(3000);
  return s.arreter();
};
