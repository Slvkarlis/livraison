// Parcours · Étape 1 (a) : Yasmine crée son compte client par SMS.
// node executer.mjs etapes/p1a-client-sms.mjs [repetition]
import { attendreSms, carton, masquerBandeau, majCast, repetition, scene, tenir } from './commun.mjs';

export default async (s, o, [mode]) => {
  const rep = mode === 'repetition'; repetition(s, rep);
  const n = String(Date.now()).slice(-6);
  const yasmine = { prenom: rep ? 'Test' : 'Yasmine', nom: rep ? 'Client' : 'Gharbi', telephone: '+21629' + n,
    email: `${rep ? 'test.client' : 'yasmine.gharbi'}${n}@exemple.tn`, motDePasse: 'admin12345' };

  await s.ouvrirStudio();
  await scene(s, { num: 'Étape 1 · Inscription', titre: 'Le client crée son compte par SMS', acteurs: ['client'], actif: 'client', fondu: false });
  await s.legende('Yasmine ouvre l’app client et choisit « Créer un compte »', 'client');
  await s.charger('client', '/');
  await s.attendre(async () => (await s.texte('client')).includes('Créer un compte'), 'connexion client', 60000);
  await masquerBandeau(s, 'client'); await tenir(800);

  await s.demarrer('p1a-client-sms');
  await carton(s, { numero: 'Étape 1 · Inscription', titre: 'Chacun rejoint la plateforme', sousTitre: 'Comptes, candidatures et validation par le responsable',
    etapes: [{ acteur: 'client', texte: 'Yasmine crée son compte par SMS' }, { acteur: 'partenaire', texte: 'Sana, gérante d’une pâtisserie, dépose sa candidature' },
      { acteur: 'coursier', texte: 'Youssef dépose sa candidature de coursier' }, { acteur: 'responsable', texte: 'Le responsable valide les dossiers et la zone' }] }, 3600);

  await tenir(1200);
  await s.clic('client', 'Créer un compte', { exact: true, dernier: true });
  await s.enCoulisse(() => s.attendreTexte('client', 'Recevoir le code', 15000));
  await masquerBandeau(s, 'client');
  await tenir(700);
  await s.saisir('client', 'Téléphone international', yasmine.telephone, { lent: 70 }); await tenir(500);
  await s.clic('client', 'Recevoir le code', { exact: true });
  const code = await s.enCoulisse(async () => { const c = await attendreSms(yasmine.telephone); await s.attendreTexte('client', 'Code SMS', 10000); return c; });
  majCast({ yasmine });

  await s.legende('Le code SMS confirme le numéro, puis elle complète son profil', 'client');
  await tenir(900);
  await s.saisir('client', 'Code SMS', code, { lent: 120 }); await tenir(400);
  for (const [champ, v] of [['Prénom', yasmine.prenom], ['Nom', yasmine.nom], ['Email', yasmine.email], ['Mot de passe', yasmine.motDePasse]]) {
    await s.saisir('client', champ, v, { lent: 25 }); await tenir(200);
  }
  await tenir(500);
  await s.clic('client', 'Confirmer et créer mon compte', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('client')).includes('Confirmer et créer mon compte'), 'compte créé', 20000));
  await masquerBandeau(s, 'client');
  await s.legende('Compte créé : Yasmine est connectée et peut choisir son adresse', 'client');
  await tenir(3200);
  return { ...(await s.arreter()), yasmine, texte: (await s.texte('client')).slice(0, 200) };
};
