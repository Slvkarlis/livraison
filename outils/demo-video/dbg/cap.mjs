import * as o from '../pilote.mjs';
const s = await o.connecter(); const sc = process.argv[2];
if (sc) await s.eval(`studio.scene(${sc})`);
await o.pause(600); console.log(await s.capture(process.argv[3] || 'voir')); s.fermer();
