// Prépare la démo « dispatch par lot, 3 restaurants » : trois clientes en livraison PRIVÉE, chacune chez un restaurant
// différent du même quartier, avec une adresse « Maison » à des endroits distincts (tournée non triviale).
// Usage : node etapes/m-preparer.mjs [repetition]
import { appel, connexion } from '../pilote.mjs';

export const CLIENTES_FILM = ['client0007@demo.fleetpulse.tn', 'client0008@demo.fleetpulse.tn', 'client0009@demo.fleetpulse.tn'];
export const CLIENTES_REPET = ['client0010@demo.fleetpulse.tn', 'client0011@demo.fleetpulse.tn', 'client0012@demo.fleetpulse.tn'];
/** Un restaurant par cliente (même zone, à moins de 750 m l'un de l'autre). */
export const RESTOS = [
  { acteur: 'partenaire', email: 'pizzalafayette@partenaire.fleetpulse.tn', nom: 'Pizza Lafayette', article: 'Pizza Margherita' },
  { acteur: 'partenaire2', email: 'leboncouscous@partenaire.fleetpulse.tn', nom: 'Le Bon Couscous', article: 'Couscous poulet' },
  { acteur: 'partenaire3', email: 'sandwicheriebabbhar@partenaire.fleetpulse.tn', nom: 'Sandwicherie Bab Bhar', article: 'Makloub escalope' },
];
/** Trois adresses du même quartier (nord du centre-ville), à ~1 km des restaurants et à 250-450 m l'une de l'autre :
 * une tournée commune est alors nettement plus courte que trois courses séparées. */
export const MAISONS_M = [
  { libelle: 'Maison', adresse: '8 Rue de Rome, Tunis', latitude: 36.8235, longitude: 10.1785 },
  { libelle: 'Maison', adresse: '5 Rue de Grèce, Tunis', latitude: 36.8212, longitude: 10.1832 },
  { libelle: 'Maison', adresse: '30 Rue de Turquie, Tunis', latitude: 36.8248, longitude: 10.1845 },
];

export async function preparer(clientes) {
  const ids = [];
  for (const [i, e] of clientes.entries()) {
    const j = await connexion(e);
    let ad = (await appel(j, 'GET', '/api/adresses')).find((x) => x.adresse === MAISONS_M[i].adresse);
    if (!ad) ad = await appel(j, 'POST', '/api/adresses', MAISONS_M[i]);
    else if (Math.abs(ad.latitude - MAISONS_M[i].latitude) + Math.abs(ad.longitude - MAISONS_M[i].longitude) > 1e-6)
      ad = await appel(j, 'PUT', `/api/adresses/${ad.id}`, MAISONS_M[i]);
    ids.push(ad.id);
  }
  for (const r of RESTOS) {
    const p = await connexion(r.email);
    const c = await appel(p, 'GET', '/api/partenaire/commerce');
    if (!c.ouvert) throw new Error(`${r.nom} est fermé`);
  }
  return { adresses: ids };
}

/** Code de collecte imprimé sur l'étiquette (lu par l'API du commerce, hors film). */
export async function codeCollecteChez(email, id) {
  const p = await connexion(email);
  return (await appel(p, 'GET', `/api/partenaire/commandes/${id}/etiquette`)).codeCollecte;
}

if (process.argv[1]?.endsWith('m-preparer.mjs')) console.log(await preparer(process.argv[2] === 'repetition' ? CLIENTES_REPET : CLIENTES_FILM));
