// Rendu image par image du studio dans Chrome headless, envoyé à ffmpeg.
// node rendre.mjs <film> images 1,5.5,12      -> captures/apercu/<film>-<t>.png
// node rendre.mjs <film> video [fps] [debut] [fin] -> sortie/<film>-muet.mp4 + sortie/<film>-reperes.json
import { lancer, pause, ICI } from './cdp.mjs';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [film = 'principal', mode = 'images', a3, a4, a5] = process.argv.slice(2);
const PORT = Number(process.env.PORT || 9450);
await lancer(PORT, 'promo-rendu-' + PORT);
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((ok) => (ws.onopen = ok));
let seq = 0; const att = new Map(); const exceptions = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const p = att.get(m.id); att.delete(m.id); m.error ? p.ko(new Error(m.error.message)) : p.ok(m.result); } else if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description); };
const cdp = (method, params = {}) => new Promise((ok, ko) => { const id = ++seq; att.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };

await cdp('Page.enable'); await cdp('Runtime.enable');
const dims = { principal: [1920, 1080], teaser: [1920, 1080], vertical: [1080, 1920] }[film] || [1920, 1080];
await cdp('Emulation.setDeviceMetricsOverride', { width: dims[0], height: dims[1], deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: `http://localhost:8095/promo/studio/index.html?film=${film}` });
for (let i = 0; i < 100; i++) { await pause(200); try { if (await ev('window.pret && window.pret.then(() => true)')) break; } catch {} }
await ev('window.pret');
const duree = await ev('window.DUREE');
const capture = async (format = 'jpeg') => Buffer.from((await cdp('Page.captureScreenshot', { format, quality: format === 'jpeg' ? 94 : undefined, optimizeForSpeed: true })).data, 'base64');

if (mode === 'images') {
  const dossier = join(ICI, 'captures', 'apercu'); mkdirSync(dossier, { recursive: true });
  for (const s of (a3 || '1,4,8').split(',').map(Number)) {
    await ev(`window.rendu(${s})`); await pause(60);
    writeFileSync(join(dossier, `${film}-${s}.png`), await capture('png'));
    console.log('image', s);
  }
} else {
  const fps = Number(a3 || 60), debut = Number(a4 || 0), fin = Number(a5 || duree);
  const sortie = join(ICI, 'sortie'); mkdirSync(sortie, { recursive: true });
  const fichier = join(sortie, `${film}-muet${a4 ? `-${debut}-${fin}` : ''}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-tune', 'film', '-movflags', '+faststart', fichier], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round((fin - debut) * fps); const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const s = debut + i / fps;
    await ev(`window.rendu(${s.toFixed(5)})`);
    const img = await capture();
    if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.log(`${film} ${s.toFixed(1)} s / ${fin} — ${((Date.now() - t0) / 1000).toFixed(0)} s écoulées`);
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  const reperes = await ev('({ gestes: MOTEUR.REPERES, transitions: FILMS[new URLSearchParams(location.search).get("film")].transitions, impacts: FILMS[new URLSearchParams(location.search).get("film")].impacts, duree: window.DUREE })');
  writeFileSync(join(sortie, `${film}-reperes${a4 ? `-${debut}-${fin}` : ''}.json`), JSON.stringify(reperes, null, 1));
  console.log('vidéo', fichier, 'en', ((Date.now() - t0) / 1000).toFixed(0), 's');
}
if (exceptions.length) console.log('EXCEPTIONS', exceptions.slice(0, 5));
await fetch(`http://127.0.0.1:${PORT}/json/close/${t.id}`); process.exit(0);
