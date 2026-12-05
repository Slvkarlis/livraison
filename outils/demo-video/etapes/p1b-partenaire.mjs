// Parcours · Étape 1 (b) : Sana dépose la candidature de sa pâtisserie.
import { masquerBandeau, majCast, repetition, scene, tenir } from './commun.mjs';

export default async (s, o, [mode]) => {
  const rep = mode === 'repetition'; repetition(s, rep);
  const n = String(Date.now()).slice(-6);
  const sana = { prenom: rep ? 'Test' : 'Sana', nom: rep ? 'Commerce' : 'Ben Amor', email: `${rep ? 'test.commerce' : 'sana.benamor'}${n}@exemple.tn`,
    telephone: '+21658' + n, motDePasse: 'admin12345', commerce: rep ? 'Commerce Test ' + n : 'Pâtisserie Dar Sana' };

  await scene(s, { num: 'Étape 1 · Inscription', titre: 'Un commerce dépose sa candidature', acteurs: ['partenaire'], actif: 'partenaire', fondu: false });
  await s.legende('Sana, gérante d’une pâtisserie, choisit « Devenir partenaire »', 'partenaire');
  await s.charger('partenaire', '/');
  await s.attendre(async () => (await s.texte('partenaire')).includes('Devenir partenaire'), 'connexion partenaire', 60000);
  await masquerBandeau(s, 'partenaire'); await tenir(800);

  await s.demarrer('p1b-partenaire');
  await tenir(1500);
  await s.clic('partenaire', 'Devenir partenaire', { exact: true, dernier: true });
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Soumettre ma candidature', 15000));
  await masquerBandeau(s, 'partenaire');
  await s.legende('Elle renseigne son identité, son commerce, sa position et son matricule fiscal', 'partenaire');
  await tenir(800);
  const champs = [['Prénom', sana.prenom], ['Nom', sana.nom], ['Email', sana.email], ['Téléphone international', sana.telephone], ['Mot de passe', sana.motDePasse],
    ['Nom du commerce', sana.commerce], ['Catégorie', 'Pâtisserie'], ['Adresse', '12 Rue de Marseille, Tunis'], ['Latitude', '36.8152'], ['Longitude', '10.1786'],
    ['Matricule fiscal', '1834562/B/M/000']];
  for (const [k, v] of champs) { await s.saisir('partenaire', k, v, { lent: 18 }); await tenir(120); }
  await tenir(600);
  await s.clic('partenaire', 'Soumettre ma candidature', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Suivi de mon dossier', 20000));
  majCast({ sana });
  await masquerBandeau(s, 'partenaire');
  await s.legende('Candidature envoyée : le dossier attend la validation d’un responsable', 'partenaire');
  await tenir(3000);
  return { ...(await s.arreter()), sana };
};
