// Étape 1 · Inscription : un coursier dépose sa candidature, le responsable la valide.
// À lancer studio rechargé (téléphones déconnectés).
import { carton, marquerBouton, masquerBandeau, pageResponsable, tenir } from './commun.mjs';

export default async (s) => {
  const n = String(Date.now()).slice(-6);
  await s.ouvrirStudio();
  await s.scene({ num: 'Étape 1 · Inscription', titre: 'Un coursier rejoint la plateforme', acteurs: ['coursier', 'responsable'], actif: 'coursier' });
  await s.legende('Youssef remplit sa candidature de coursier', 'coursier');
  await s.charger('coursier', '/candidature');
  await s.attendre(async () => (await s.texte('coursier')).includes('Soumettre'), 'formulaire', 60000);
  await masquerBandeau(s, 'coursier');
  await pageResponsable(s, '/dossiers', 'Dossiers de candidature');

  await s.demarrer('01-inscription');
  await carton(s, { numero: 'Étape 1 · Inscription', titre: 'Un coursier rejoint la plateforme', sousTitre: 'Candidature depuis l’app, validation au back-office',
    etapes: [{ acteur: 'coursier', texte: 'Youssef dépose sa candidature' }, { acteur: 'responsable', texte: 'Le responsable examine et valide le dossier' }, { acteur: 'coursier', texte: 'Son espace coursier s’ouvre' }] });

  const champs = { 'Prénom': 'Youssef', 'Nom': 'Trabelsi', 'Email': `youssef.trabelsi${n}@exemple.tn`, 'Téléphone international': '+21655' + n,
    'Mot de passe': 'admin12345', 'Numéro de pièce': '08' + n, 'Véhicule': 'Scooter 125 · 214 TU 7781' };
  for (const [k, v] of Object.entries(champs)) { await s.saisir('coursier', k, v); await tenir(120); }
  await tenir(500);
  await s.clic('coursier', 'Soumettre ma candidature', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Suivi de mon dossier', 20000));
  await s.legende('Candidature envoyée : le dossier attend un responsable', 'coursier');
  await tenir(1800);

  await s.legende('Le responsable ouvre le dossier de Youssef', 'responsable');
  await s.enCoulisse(async () => {
    await s.clic('responsable', 'Actualiser', { exact: true }); await s.attendreTexte('responsable', champs.Email);
    await marquerBouton(s, 'responsable', champs.Email, 'dossier-youssef');
  });
  await tenir(700);
  await s.clic('responsable', 'dossier-youssef', { exact: true });
  await tenir(1600);
  await s.legende('Dossier validé : l’action est inscrite au journal d’audit', 'responsable');
  await s.clic('responsable', 'Valider le dossier', { exact: true }); await tenir(900);
  await s.clic('responsable', 'Confirmer', { exact: true });
  await tenir(1800);

  await s.legende('Youssef actualise : son espace coursier est ouvert', 'coursier');
  await s.clic('coursier', 'Actualiser le statut', { exact: true });
  await s.enCoulisse(async () => {
    for (let i = 0; i < 4; i++) {
      try { await s.attendreTexte('coursier', 'Bonjour Youssef', 7000); return; } catch { await s.clic('coursier', 'Actualiser le statut', { exact: true }).catch(() => {}); }
    }
    throw new Error('espace coursier non ouvert');
  });
  await tenir(2600);
  return s.arreter();
};
