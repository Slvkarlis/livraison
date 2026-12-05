// Audit + captures du back-office responsable (1440x900 @2x).
import { page, pause, ICI } from './cdp.mjs';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';

const BASE = 'http://localhost:5173';
const SORTIE = join(ICI, 'captures', 'web');
const PAGES = (process.argv[2] || 'accueil,commandes,dispatch,suivi-live,bi-operations,bi-finance,bi-partenaires,bi-coursiers,previsions,prospection,quartier,simulateur,pilote,finance,livreurs,vehicules,zones,reclamations,dossiers,audit').split(',');

const p = await page();
await p.taille(1440, 900, 2);
await p.aller(BASE + '/connexion', 3000);
if ((await p.texte()).includes('Mot de passe')) {
  await p.saisir('input:not([type=password])', 'admin@fleetpulse.tn');
  await p.saisir('input[type=password]', 'admin12345');
  await p.clic('Se connecter', { dernier: true });
  await pause(3500);
}
const resume = {};
for (const nom of PAGES) {
  await p.aller(`${BASE}/${nom}`, 6500);
  await p.eval(`(() => { const s = document.createElement('style'); s.textContent = '.bandeau-connexion,#error-toast{display:none!important}'; document.head.appendChild(s); })()`);
  await pause(800);
  await p.capture(join(SORTIE, nom + '.png'));
  const hauteur = await p.eval('document.documentElement.scrollHeight');
  if (hauteur > 1000) await p.capture(join(SORTIE, nom + '-plein.png'), { pleinePage: true });
  resume[nom] = { hauteur, texte: (await p.texte()).slice(0, 1500) };
  console.log(nom, hauteur);
}
writeFileSync(join(SORTIE, 'audit.json'), JSON.stringify(resume, null, 1));
console.log('erreurs:', p.erreurs.slice(0, 5));
await p.fermer();
process.exit(0);
