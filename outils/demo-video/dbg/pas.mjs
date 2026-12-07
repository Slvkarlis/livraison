// node dbg/pas.mjs acteur "js des actions"  -> exécute puis affiche boutons + capture
import * as o from '../pilote.mjs';
import * as c from '../etapes/commun.mjs';
const s = await o.connecter(); const [acteur, code, scene] = process.argv.slice(2);
try {
  if (scene) await s.eval(`studio.scene(${scene})`);
  if (code) await (new Function('s', 'o', 'c', `return (async () => { ${code} })()`))(s, o, c);
  await o.pause(1200);
  console.log((await s.boutons(acteur)).split('\n').filter(l => !/@-?\d{4,}$/.test(l)).slice(0, 70).join('\n'));
  console.log(await s.capture('voir'));
} catch (e) { console.log('ERR', e.message); console.log(await s.capture('voir')); }
s.fermer();
