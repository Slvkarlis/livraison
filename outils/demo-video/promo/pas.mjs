// Usage : node pas.mjs <role> <fichier-js-ou-code> — exécute des gestes sur le Chrome d'un rôle (`p`, `pause`).
import { role, pause } from './cdp.mjs';
import { readFileSync, existsSync } from 'node:fs';
const [nom, code] = process.argv.slice(2);
const p = await role(nom);
const src = existsSync(code) ? readFileSync(code, 'utf8') : code;
const fn = new (Object.getPrototypeOf(async function () {}).constructor)('p', 'pause', src);
try { const r = await fn(p, pause); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); }
catch (e) { console.error('ERREUR', e.message); }
if (p.erreurs.length) console.log('exceptions:', p.erreurs.slice(0, 3));
p.detacher(); process.exit(0);
