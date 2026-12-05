// Annule les commandes en attente des clientes de la démo 3 restaurants (répétition).
import { appel, connexion } from '../pilote.mjs';
import { CLIENTES_FILM, CLIENTES_REPET } from '../etapes/m-preparer.mjs';
const admin = await connexion('admin@fleetpulse.tn');
for (const e of process.argv[2] === 'film' ? CLIENTES_FILM : CLIENTES_REPET) {
  const t = await connexion(e);
  const l = await appel(t, 'GET', '/api/commandes/mes').catch(() => appel(t, 'GET', '/api/livraisons/mes'));
  for (const c of (l.contenu || l)) if (['PENDING_PARTNER', 'ACCEPTEE', 'EN_PREPARATION', 'PRETE', 'AFFECTEE'].includes(c.statut))
    console.log(e, c.id, c.statut, c.statut === 'PENDING_PARTNER'
      ? await appel(t, 'PUT', `/api/commandes/${c.id}/annuler`, { motif: 'Répétition' }).then((r) => r.statut).catch((x) => x.message.slice(0, 120))
      : await appel(admin, 'PUT', `/api/admin/commandes/${c.id}/annuler`, { motif: 'Répétition de la démo vidéo' }).then((r) => r.statut).catch((x) => x.message.slice(0, 120)));
}
