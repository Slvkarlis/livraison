// Exécute un script d'étape : node executer.mjs etapes/x.mjs  (le module exporte default async (studio, outils) => {})
import * as outils from './pilote.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const studio = await outils.connecter();
try { const r = await (await import(pathToFileURL(resolve(process.argv[2])).href)).default(studio, outils, process.argv.slice(3)); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); }
catch (e) { console.error('ERREUR', e.message); process.exitCode = 1; }
finally {
  if (studio.enregistrement) { try { studio.enregistrement.ff.kill(); } catch {} }
  const j = studio.journal;
  if (j.exceptions.length || j.api.length || j.console.length) console.log('JOURNAL', JSON.stringify({ exceptions: j.exceptions.slice(0, 5), api: j.api.slice(0, 10), console: j.console.slice(0, 5) }, null, 1));
  studio.fermer();
}
