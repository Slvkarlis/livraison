import { CAST, connecter, masquerBandeau } from './commun.mjs';
export default async (s, o) => {
  await s.ouvrirStudio();
  await s.scene({ num: '', titre: 'Préparation', acteurs: ['client', 'partenaire', 'coursier'] });
  for (const a of ['client', 'partenaire', 'coursier']) await s.charger(a, '/connexion');
  for (const a of ['client', 'partenaire', 'coursier']) { await s.attendre(async () => (await s.texte(a)).includes('Mot de passe'), a, 60000); await o.pause(500); await connecter(s, a, CAST[a]); }
  await o.pause(6000);
  for (const a of ['client', 'partenaire', 'coursier']) await masquerBandeau(s, a);
  await s.capture('demo-connexions');
  return Object.fromEntries(await Promise.all(['client', 'partenaire', 'coursier'].map(async (a) => [a, (await s.texte(a)).slice(0, 400)])));
};
