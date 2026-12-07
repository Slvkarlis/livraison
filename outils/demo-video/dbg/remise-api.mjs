// node dbg/remise-api.mjs <emailClient> <codeSuivi> : remise par l'API (répétition uniquement).
import { appel, connexion } from '../pilote.mjs';
const [email, code] = process.argv.slice(2);
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn'), c = await connexion(email);
const e = (await appel(k, 'GET', '/api/livreur/lots'))[0].etapes.find((x) => x.codeSuivi === code && x.type === 'LIVRAISON');
const qr = await appel(c, 'GET', `/api/commandes/${e.commandeId}/qr-remise`), m = await appel(k, 'GET', `/api/livreur/missions/${e.commandeId}`);
console.log((await appel(k, 'POST', `/api/livreur/missions/${e.commandeId}/remise`, { montantEncaisse: m.montantACollecter, motifEcart: null, preuve: qr.contenuQr })).statut);
