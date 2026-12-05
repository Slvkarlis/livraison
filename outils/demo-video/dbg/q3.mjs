import { appel, connexion } from '../pilote.mjs';
const a = await connexion('admin@fleetpulse.tn');
const c = await appel(a,'GET','/api/admin/comptes'); const l=c.content||c;
const x=l.find(x=>x.email.startsWith('chezamira')); console.log(x.latitude,x.longitude,x.adresse);
const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn');
console.log(JSON.stringify(await appel(k,'GET','/api/livreur/disponibilite')));
console.log(JSON.stringify(await appel(a,'GET','/api/admin/dispatch/supervision')).slice(0,1500));
