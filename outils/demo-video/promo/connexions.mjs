// Connecte les quatre rôles (comptes de démonstration).
import { role, pause } from './cdp.mjs';
const COMPTES = { web: 'admin@fleetpulse.tn', client: 'client0001@demo.fleetpulse.tn', partenaire: 'chezamira@partenaire.fleetpulse.tn', coursier: 'karim.bouaziz@livreur.fleetpulse.tn' };
await Promise.all(Object.entries(COMPTES).map(async ([nom, email]) => {
  const p = await role(nom);
  await p.aller(p.role.url + (nom === 'web' ? '/accueil' : ''), 7000);
  if ((await p.texte()).includes('Mot de passe')) {
    await p.saisir('input:not([type=password])', email); await p.saisir('input[type=password]', 'admin12345');
    await p.clic('Se connecter', { dernier: true }); await pause(7000);
  }
  console.log(nom, (await p.texte()).replace(/\s+/g, ' ').slice(0, 120));
  p.detacher();
}));
process.exit(0);
