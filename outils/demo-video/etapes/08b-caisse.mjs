// Plan de fin de l'étape 8 : la caisse du coursier après le dépôt.
import { naviguer, tenir } from './commun.mjs';
export default async (s) => {
  await naviguer(s, 'coursier', '/');
  await s.attendreTexte('coursier', 'Bonjour Karim', 15000);
  await s.clic('coursier', 'Caisse', { exact: true });
  await s.attendre(async () => /Espèces en main/i.test(await s.texte('coursier')), 'caisse', 20000);
  await tenir(1500);
  await s.eval('studio.actif("coursier")');
  await s.legende('Côté coursier, la caisse est remise à zéro', 'coursier');
  await s.demarrer('08b-caisse');
  await tenir(3500);
  const r = await s.arreter();
  return { ...r, texte: (await s.texte('coursier')).slice(0, 300) };
};
