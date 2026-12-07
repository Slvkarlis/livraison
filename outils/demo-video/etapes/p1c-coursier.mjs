// Parcours · Étape 1 (c) : Youssef dépose sa candidature de coursier.
import { masquerBandeau, majCast, repetition, scene, tenir } from './commun.mjs';

export default async (s, o, [mode]) => {
  const rep = mode === 'repetition'; repetition(s, rep);
  const n = String(Date.now()).slice(-6);
  const youssef = { prenom: rep ? 'Test' : 'Youssef', nom: rep ? 'Coursier' : 'Trabelsi', email: `${rep ? 'test.coursier' : 'youssef.trabelsi'}${n}@exemple.tn`,
    telephone: '+21655' + n, motDePasse: 'admin12345' };

  await scene(s, { num: 'Étape 1 · Inscription', titre: 'Un coursier dépose sa candidature', acteurs: ['coursier'], actif: 'coursier', fondu: false });
  await s.legende('Il renseigne son identité, sa pièce d’identité et son véhicule', 'coursier');
  await s.charger('coursier', '/candidature');
  await s.attendre(async () => (await s.texte('coursier')).includes('Soumettre'), 'formulaire coursier', 60000);
  await masquerBandeau(s, 'coursier'); await tenir(800);

  await s.demarrer('p1c-coursier');
  await tenir(1200);
  const champs = [['Prénom', youssef.prenom], ['Nom', youssef.nom], ['Email', youssef.email], ['Téléphone international', youssef.telephone],
    ['Mot de passe', youssef.motDePasse], ['Numéro de pièce', '08' + n], ['Véhicule', 'Scooter 125 · 214 TU 7781']];
  for (const [k, v] of champs) { await s.saisir('coursier', k, v, { lent: 18 }); await tenir(120); }
  await tenir(600);
  await s.clic('coursier', 'Soumettre ma candidature', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Suivi de mon dossier', 20000));
  majCast({ youssef });
  await masquerBandeau(s, 'coursier');
  await s.legende('Candidature envoyée : le dossier attend la validation d’un responsable', 'coursier');
  await tenir(3000);
  return { ...(await s.arreter()), youssef };
};
