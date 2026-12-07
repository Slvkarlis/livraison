// Solde par l'API les lots de Karim (offres acceptées, collecte, remise) : remise à zéro entre deux prises.
import { appel, connexion, pause } from '../pilote.mjs';
import { VOISINS_FILM, VOISINS_REPET } from './q-preparer.mjs';
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn'), p = await connexion('chezamira@partenaire.fleetpulse.tn');
const clients = [];
for (const e of [...VOISINS_FILM, ...VOISINS_REPET]) clients.push(await connexion(e).catch((x) => { console.log(e, x.message.slice(0, 80)); return null; }));
clients.splice(0, clients.length, ...clients.filter(Boolean));
for (const o of await appel(k, 'GET', '/api/livreur/offres')) await appel(k, 'PUT', `/api/livreur/offres/${o.id}/accepter`).catch((e) => console.log(e.message));
for (const lot of await appel(k, 'GET', '/api/livreur/lots')) {
  for (const e of lot.etapes.filter((x) => x.type === 'COLLECTE')) {
    const et = await appel(p, 'GET', `/api/partenaire/commandes/${e.commandeId}/etiquette`).catch(() => null);
    if (et) await appel(k, 'POST', `/api/livreur/missions/${e.commandeId}/collecte`, { code: et.codeCollecte }).catch((x) => console.log(x.message.slice(0, 120)));
  }
  for (const e of lot.etapes.filter((x) => x.type !== 'COLLECTE')) {
    const m = await appel(k, 'GET', `/api/livreur/missions/${e.commandeId}`);
    for (const c of clients) {
      const qr = await appel(c, 'GET', `/api/commandes/${e.commandeId}/qr-remise`).catch(() => null);
      if (!qr) continue;
      await appel(k, 'POST', `/api/livreur/missions/${e.commandeId}/remise`, { montantEncaisse: m.montantACollecter, motifEcart: null, preuve: qr.contenuQr }).catch((x) => console.log(x.message.slice(0, 120)));
      console.log('livrée', e.commandeId); break;
    }
  }
}
await pause(500);
console.log('reste', (await appel(k, 'GET', '/api/livreur/lots')).length);
