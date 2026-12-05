// Ouvre le studio et connecte trois clientes, trois restaurants et le coursier (arg « repetition » : clientes de répétition).
// Retourne les prénoms lus dans l'application, réutilisés par m-lot.mjs.
import { CAST, connecter, masquerBandeau } from './commun.mjs';
import { CLIENTES_FILM, CLIENTES_REPET, MAISONS_M, RESTOS } from './m-preparer.mjs';
import { writeFileSync } from 'node:fs';
export const FICHIER_NOMS = new URL('../../../.tmp/m-noms.json', import.meta.url);
export const CLIENTS = ['client', 'client2', 'client3'];

export default async (s, o, args = []) => {
  const clientes = args[0] === 'repetition' ? CLIENTES_REPET : CLIENTES_FILM;
  await s.ouvrirStudio();
  const comptes = { client: clientes[0], client2: clientes[1], client3: clientes[2], coursier: CAST.coursier };
  for (const r of RESTOS) comptes[r.acteur] = r.email;
  const paires = [['client', 'client2'], ['client3', 'partenaire'], ['partenaire2', 'partenaire3'], ['coursier']];
  await s.scene({ num: '', titre: 'Préparation', acteurs: paires[0], noms: Object.fromEntries(RESTOS.map((r) => [r.acteur, r.nom])) });
  for (const a of paires.flat()) await s.charger(a, '/connexion');
  for (const p of paires) {
    await s.scene({ acteurs: p });
    for (const a of p) {
      await s.attendre(async () => (await s.texte(a)).includes('Mot de passe'), a, 60000); await o.pause(400);
      await connecter(s, a, comptes[a]); await o.pause(1500);
    }
  }
  await o.pause(5000);
  for (const a of paires.flat()) await masquerBandeau(s, a);
  const noms = {};
  for (const [i, a] of CLIENTS.entries()) {
    await s.scene({ acteurs: [a] });
    if (!(await s.texte(a)).includes(MAISONS_M[i].adresse)) {
      await s.clic(a, 'css:[aria-label^="Adresse de livraison"]'); await o.pause(1500);
      await s.clic(a, 'Maison, ' + MAISONS_M[i].adresse, { exact: true }); await o.pause(2500);
      if (!(await s.texte(a)).includes(MAISONS_M[i].adresse)) throw new Error('adresse Maison non choisie pour ' + a);
    }
    noms[a] = (await s.texte(a)).match(/([A-ZÀ-Ý][\p{L}-]+), qu’est-ce qui/u)?.[1] ?? `Cliente ${i + 1}`;
  }
  writeFileSync(FICHIER_NOMS, JSON.stringify(noms));
  await s.scene({ acteurs: CLIENTS, noms });
  await s.capture('m-connexions');
  return noms;
};
