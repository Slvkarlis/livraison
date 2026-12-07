// Répétition : Karim accepte le lot proposé et collecte les colis (API), pour tester l'écran de livraison.
import { appel, connexion, pause } from '../pilote.mjs';
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn'), p = await connexion('chezamira@partenaire.fleetpulse.tn');
let o = [];
for (let i = 0; i < 15 && !o.length; i++) { o = await appel(k, 'GET', '/api/livreur/offres'); if (!o.length) await pause(2000); }
const lot = await appel(k, 'PUT', `/api/livreur/offres/${o[0].id}/accepter`);
for (const e of lot.etapes.filter((x) => x.type === 'COLLECTE')) {
  const et = await appel(p, 'GET', `/api/partenaire/commandes/${e.commandeId}/etiquette`);
  await appel(k, 'POST', `/api/livreur/missions/${e.commandeId}/collecte`, { code: et.codeCollecte });
}
console.log(JSON.stringify((await appel(k, 'GET', '/api/livreur/lots'))[0].etapes.map((e) => [e.type, e.codeSuivi, e.libelle])));
