// Vérifie par l'API que trois commandes privées (3 restaurants) forment un seul lot (répétition).
import { appel, connexion, pause } from '../pilote.mjs';
import { CLIENTES_REPET, RESTOS, MAISONS_M } from '../etapes/m-preparer.mjs';
import { randomUUID } from 'node:crypto';
const ids = [];
const PART = { 'Pizza Lafayette': 102, 'Le Bon Couscous': 103, 'Sandwicherie Bab Bhar': 104 };
for (const [i, e] of CLIENTES_REPET.entries()) {
  const t = await connexion(e), r = RESTOS[i];
  const ad = (await appel(t, 'GET', '/api/adresses')).find((x) => x.adresse === MAISONS_M[i].adresse);
  const p = (await appel(t, 'GET', `/api/partenaires/${PART[r.nom]}/produits?adresseId=${ad.id}`)).find((x) => x.nom === r.article);
  const panier = { partenaireId: PART[r.nom], adresseId: ad.id, lignes: [{ produitId: p.id, quantite: 1 }], modePaiement: 'COD', modeLivraison: 'PRIVEE' };
  const d = await appel(t, 'POST', '/api/commandes/devis', panier);
  const c = await appel(t, 'POST', '/api/commandes', { ...panier, devisEmpreinte: d.empreinte, cleIdempotence: randomUUID() });
  ids.push(c.id);
}
for (const [i, id] of ids.entries()) {
  const p = await connexion(RESTOS[i].email);
  await appel(p, 'PUT', `/api/partenaire/commandes/${id}/accepter`, { tempsPreparationMinutes: 10 });
  await appel(p, 'PUT', `/api/partenaire/commandes/${id}/prete`);
}
console.log('prêtes', ids);
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn');
for (let i = 0; i < 25; i++) { const o = await appel(k, 'GET', '/api/livreur/offres'); if (o.length) { console.log(JSON.stringify({ n: o[0].nbCommandes, src: o[0].source, km: o[0].distanceKm, min: o[0].dureeMinutes, etapes: o[0].etapes.map((e) => e.type[0] + ' ' + e.libelle.split(' — ')[0]) })); break; } await pause(3000); }
