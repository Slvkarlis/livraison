// Répétition API : 3 voisins commandent en QUARTIER chez Chez Amira, commerce accepte/prépare, offre au coursier.
import { appel, connexion, pause } from '../pilote.mjs';
import { preparer, VOISINS_REPET } from '../etapes/q-preparer.mjs';
const { adresses } = await preparer(VOISINS_REPET);
const p = await connexion('chezamira@partenaire.fleetpulse.tn');
const produit = (await appel(p, 'GET', '/api/partenaire/produits')).find((x) => x.disponible !== false);
const cmd = [];
for (const [i, e] of VOISINS_REPET.entries()) {
  const j = await connexion(e);
  if (i > 0) console.log('proches', JSON.stringify(await appel(j, 'GET', '/api/quartier/groupes-proches?adresseId=' + adresses[i])));
  const panier = { partenaireId: produit.partenaireId, adresseId: adresses[i], lignes: [{ produitId: produit.id, quantite: 1 }], modeLivraison: 'QUARTIER', cleIdempotence: crypto.randomUUID() };
  const d = await appel(j, 'POST', '/api/commandes/devis', panier);
  console.log('devis', JSON.stringify(d).slice(0, 400));
  const c = await appel(j, 'POST', '/api/commandes', { ...panier, devisEmpreinte: d.empreinte });
  console.log('cmd', c.id, c.statut, c.groupeQuartierId, c.fraisLivraison);
  cmd.push(c);
}
for (const c of cmd) { await appel(p, 'PUT', `/api/partenaire/commandes/${c.id}/accepter`, { tempsPreparationMinutes: 10 }); }
for (const c of cmd) { await appel(p, 'PUT', `/api/partenaire/commandes/${c.id}/preparation/debut`); await appel(p, 'PUT', `/api/partenaire/commandes/${c.id}/prete`); }
const a = await connexion('admin@fleetpulse.tn');
console.log('groupes', JSON.stringify((await appel(a, 'GET', '/api/admin/quartier/groupes')).slice(0, 1)).slice(0, 600));
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn');
for (let i = 0; i < 15; i++) { const o = await appel(k, 'GET', '/api/livreur/offres'); if (o.length) { console.log('offre', JSON.stringify(o).slice(0, 900)); break; } await pause(2000); }
