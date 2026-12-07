// Refuse (côté commerce, avec motif) les commandes de Chez Amira encore en attente : nettoyage entre deux prises.
import { appel, connexion } from '../pilote.mjs';
import { CAST } from './commun.mjs';
const p = await connexion(CAST.partenaire);
const liste = await appel(p, 'GET', '/api/partenaire/commandes').catch((e) => { console.log(e.message); return []; });
for (const c of (Array.isArray(liste) ? liste : liste.contenu ?? [])) {
  if (c.statut === 'PENDING_PARTNER') { await appel(p, 'PUT', `/api/partenaire/commandes/${c.id}/refuser`, { motif: 'RUPTURE', commentaire: 'Prise de vue annulée' }); console.log('refusée', c.id); }
}
