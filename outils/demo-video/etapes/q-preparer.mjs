// Prépare la démo « livraison de quartier » : commerce activé, trois voisins avec une adresse « Maison » proche,
// coursiers de répétition hors service. Usage : node etapes/q-preparer.mjs [repetition]
import { appel, connexion } from '../pilote.mjs';
export const VOISINS_FILM = ['client0001@demo.fleetpulse.tn', 'client0002@demo.fleetpulse.tn', 'client0003@demo.fleetpulse.tn'];
export const VOISINS_REPET = ['client0004@demo.fleetpulse.tn', 'client0005@demo.fleetpulse.tn', 'client0006@demo.fleetpulse.tn'];
// Trois immeubles voisins, à moins de 400 m de la première (rayon du groupe), espacés pour être lisibles sur la carte.
export const MAISONS = [
  { libelle: 'Maison', adresse: '14 Rue d’Espagne, Tunis', latitude: 36.8118, longitude: 10.1768 },
  { libelle: 'Maison', adresse: '3 Rue de Hollande, Tunis', latitude: 36.8139, longitude: 10.1788 },
  { libelle: 'Maison', adresse: '22 Rue d’Italie, Tunis', latitude: 36.8100, longitude: 10.1795 },
];
export async function preparer(voisins) {
  const a = await connexion('admin@fleetpulse.tn');
  const amira = (await appel(a, 'GET', '/api/admin/quartier/commerces')).find((c) => c.nomCommerce === 'Chez Amira');
  await appel(a, 'PUT', `/api/admin/quartier/commerces/${amira.id}`, { groupesQuartierActifs: true });
  const ids = [];
  for (const [i, e] of voisins.entries()) {
    const j = await connexion(e);
    let ad = (await appel(j, 'GET', '/api/adresses')).find((x) => x.adresse === MAISONS[i].adresse);
    if (!ad) ad = await appel(j, 'POST', '/api/adresses', MAISONS[i]);
    else if (Math.abs(ad.latitude - MAISONS[i].latitude) + Math.abs(ad.longitude - MAISONS[i].longitude) > 1e-6)
      ad = await appel(j, 'PUT', `/api/adresses/${ad.id}`, MAISONS[i]);
    ids.push(ad.id);
  }
  return { commerce: amira.id, adresses: ids };
}
if (process.argv[1]?.endsWith('q-preparer.mjs')) console.log(await preparer(process.argv[2] === 'repetition' ? VOISINS_REPET : VOISINS_FILM));
