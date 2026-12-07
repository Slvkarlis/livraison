import { scene, masquerBandeau } from '../etapes/commun.mjs';
export default async (s, o, [acteurs = 'partenaire,client', nom = 'voir']) => {
  const a = acteurs.split(',');
  await s.scene({ num: 'Debug', titre: 'Debug', acteurs: a, actif: a[0] });
  for (const x of a) await masquerBandeau(s, x).catch(() => {});
  await new Promise((r) => setTimeout(r, 1200));
  await s.capture(nom);
  return Object.fromEntries(await Promise.all(a.map(async (x) => [x, (await s.texte(x)).slice(0, 600)])));
};
