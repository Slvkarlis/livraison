// Remise par l'API du coursier, avec le QR que le client affiche (la caméra ne peut pas scanner dans le studio).
import { appel, connexion } from '../pilote.mjs';
import { CAST } from './commun.mjs';
export async function remettre(id) {
  const c = await connexion(CAST.client), k = await connexion(CAST.coursier);
  const qr = await appel(c, 'GET', `/api/commandes/${id}/qr-remise`);
  const m = await appel(k, 'GET', `/api/livreur/missions/${id}`);
  return appel(k, 'POST', `/api/livreur/missions/${id}/remise`, { montantEncaisse: m.montantACollecter, motifEcart: null, preuve: qr.contenuQr });
}
if (process.argv[2]) console.log((await remettre(Number(process.argv[2]))).statut);
