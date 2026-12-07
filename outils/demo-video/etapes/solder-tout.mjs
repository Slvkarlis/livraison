// Remet Chez Amira à zéro entre deux prises : en attente -> refusée ; acceptée / en préparation -> prête puis livrée par Amine.
import { appel, connexion } from '../pilote.mjs';
import { CAST } from './commun.mjs';
import { execFileSync } from 'node:child_process';
const p = await connexion(CAST.partenaire);
const liste = await appel(p, 'GET', '/api/partenaire/commandes');
let pretes = 0;
for (const c of (Array.isArray(liste) ? liste : liste.contenu ?? [])) {
  const b = `/api/partenaire/commandes/${c.id}`;
  if (c.statut === 'PENDING_PARTNER') { await appel(p, 'PUT', b + '/refuser', { motif: 'RUPTURE', commentaire: 'Prise de vue annulée' }); console.log('refusée', c.id); }
  if (c.statut === 'ACCEPTEE') await appel(p, 'PUT', b + '/preparation/debut');
  if (['ACCEPTEE', 'EN_PREPARATION'].includes(c.statut)) { await appel(p, 'PUT', b + '/prete'); pretes++; }
  if (c.statut === 'PRETE') pretes++;
}
if (pretes) console.log(execFileSync('node', [new URL('./solder-commande.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')], { encoding: 'utf8' }));
