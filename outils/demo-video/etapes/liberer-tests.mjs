// Remet hors service tous les coursiers sauf Karim (comptes de répétition), refuse leurs offres en attente.
import { appel, connexion } from '../pilote.mjs';
const a = await connexion('admin@fleetpulse.tn');
for (const l of await appel(a, 'GET', '/api/admin/livreurs')) {
  if (l.email.startsWith('karim') && !process.argv.includes('--tous')) continue;
  try {
    const j = await connexion(l.email);
    for (const of of await appel(j, 'GET', '/api/livreur/offres')) await appel(j, 'PUT', `/api/livreur/offres/${of.id}/refuser`, { motif: 'Répétition' }).catch((e) => console.log(e.message));
    const d = await appel(j, 'GET', '/api/livreur/disponibilite');
    if (d.disponible) { await appel(j, 'PUT', '/api/livreur/disponibilite', { disponible: false }); console.log('hors service :', l.email); }
  } catch (e) { console.log(l.email, e.message.slice(0, 120)); }
}
