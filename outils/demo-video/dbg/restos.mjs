import { appel, connexion } from '../pilote.mjs';
const c = await connexion('client0001@demo.fleetpulse.tn');
const r = await appel(c, 'GET', '/api/partenaires?adresseId=7').catch((e) => e.message);
const l = Array.isArray(r) ? r : (r.contenu || r.partenaires || r);
console.log(JSON.stringify(l, null, 0).slice(0, 3000));
