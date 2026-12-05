// Fait livrer par un coursier de répétition (Amine) les commandes prêtes de Chez Amira restées hors film.
import { appel, connexion, pause } from '../pilote.mjs';
import { CAST } from './commun.mjs';
const k = await connexion('amine.benali@livreur.fleetpulse.tn');
const p = await connexion(CAST.partenaire), c = await connexion(CAST.client);
await appel(k, 'PUT', '/api/livreur/disponibilite', { disponible: true, latitude: 36.8, longitude: 10.178 });
for (let i = 0; i < 10; i++) {
  const offres = await appel(k, 'GET', '/api/livreur/offres');
  if (!offres.length) { await pause(2000); continue; }
  for (const of of offres) {
    await appel(k, 'PUT', `/api/livreur/offres/${of.id}/accepter`);
    for (const e of of.etapes.filter((x) => x.type === 'COLLECTE')) {
      const id = e.commandeId;
      const et = await appel(p, 'GET', `/api/partenaire/commandes/${id}/etiquette`);
      await appel(k, 'POST', `/api/livreur/missions/${id}/collecte`, { code: et.codeCollecte });
      const qr = await appel(c, 'GET', `/api/commandes/${id}/qr-remise`);
      const m = await appel(k, 'GET', `/api/livreur/missions/${id}`);
      await appel(k, 'POST', `/api/livreur/missions/${id}/remise`, { montantEncaisse: m.montantACollecter, motifEcart: null, preuve: qr.contenuQr });
      console.log('soldée', id);
    }
  }
  break;
}
await appel(k, 'PUT', '/api/livreur/disponibilite', { disponible: false });
