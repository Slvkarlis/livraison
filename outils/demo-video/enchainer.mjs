// Enchaîne plusieurs étapes dans le même processus (sans délai entre elles) :
//   node enchainer.mjs <mode|-> etapes/a.mjs etapes/b.mjs ...
import * as outils from './pilote.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [mode, ...fichiers] = process.argv.slice(2);
const studio = await outils.connecter();
try {
  for (const f of fichiers) {
    const t0 = Date.now();
    const r = await (await import(pathToFileURL(resolve(f)).href)).default(studio, outils, mode === '-' ? [] : [mode]);
    console.log(`OK ${f} (${((Date.now() - t0) / 1000).toFixed(1)} s)`, r === undefined ? '' : JSON.stringify(r).slice(0, 300));
  }
} catch (e) { console.error('ERREUR', e.message); process.exitCode = 1; }
finally {
  if (studio.enregistrement) { try { studio.enregistrement.ff.kill(); } catch {} }
  const j = studio.journal;
  if (j.exceptions.length || j.api.length) console.log('JOURNAL', JSON.stringify({ exceptions: j.exceptions.slice(0, 5), api: j.api.slice(0, 10) }, null, 1));
  studio.fermer();
}
