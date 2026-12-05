// Ouvre le studio et connecte les trois voisins, le commerce et le coursier (arg « repetition » : voisins de répétition).
import { CAST, connecter, masquerBandeau } from './commun.mjs';
import { MAISONS, VOISINS_FILM, VOISINS_REPET } from './q-preparer.mjs';
export const NOMS_FILM = { client: 'Hana', client2: 'Dorra', client3: 'Asma' };
export const NOMS_REPET = { client: 'Ghada', client2: 'Ons', client3: 'Fatma' };
export default async (s, o, args = []) => {
  const voisins = args[0] === 'repetition' ? VOISINS_REPET : VOISINS_FILM;
  await s.ouvrirStudio();
  const acteurs = ['client', 'client2', 'client3', 'partenaire', 'coursier'];
  await s.scene({ num: '', titre: 'Préparation', acteurs: ['client', 'client2', 'client3'], noms: args[0] === 'repetition' ? NOMS_REPET : NOMS_FILM });
  const comptes = { client: voisins[0], client2: voisins[1], client3: voisins[2], partenaire: CAST.partenaire, coursier: CAST.coursier };
  for (const a of acteurs) await s.charger(a, '/connexion');
  for (const a of acteurs) {
    if (a === 'partenaire') await s.scene({ acteurs: ['partenaire', 'coursier'] });
    await s.attendre(async () => (await s.texte(a)).includes('Mot de passe'), a, 60000); await o.pause(400); await connecter(s, a, comptes[a]); await o.pause(800); }
  await o.pause(6000);
  for (const a of acteurs) await masquerBandeau(s, a);
  // Chaque voisine livre à son adresse « Maison » (les comptes de démo ont aussi un « Bureau » plus loin).
  for (const [i, a] of ['client', 'client2', 'client3'].entries()) {
    await s.scene({ acteurs: ['client', 'client2', 'client3'].slice(i < 2 ? 0 : 1, i < 2 ? 2 : 3) });
    if ((await s.texte(a)).includes(MAISONS[i].adresse)) continue;
    await s.clic(a, 'css:[aria-label^="Adresse de livraison"]'); await o.pause(1500);
    await s.clic(a, 'Maison, ' + MAISONS[i].adresse, { exact: true }); await o.pause(2500);
    if (!(await s.texte(a)).includes(MAISONS[i].adresse)) throw new Error('adresse Maison non choisie pour ' + a);
  }
  await s.scene({ acteurs: ['client', 'client2', 'client3'] });
  await s.capture('q-connexions');
  return Object.fromEntries(await Promise.all(acteurs.map(async (a) => [a, (await s.texte(a)).slice(0, 300)])));
};
