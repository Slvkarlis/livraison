// node etapes/api-etat.mjs : état rapide (offres de Karim, commandes en cours de Chez Amira)
import { appel, connexion } from '../pilote.mjs';
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn');
console.log('offres', JSON.stringify(await appel(k, 'GET', '/api/livreur/offres')).slice(0, 300));
console.log('missions', JSON.stringify(await appel(k, 'GET', '/api/livreur/missions')).slice(0, 300));
console.log('dispo', JSON.stringify(await appel(k, 'GET', '/api/livreur/disponibilite')).slice(0, 300));
