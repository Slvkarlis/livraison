// Montage des démos quartier / dispatch par lot (mêmes réglages que monter.mjs) :
//   videos/demo-livraison-de-quartier.mp4, videos/demo-dispatch-par-lot.mp4, videos/demo-quartier-et-lot.mp4
//   et videos/demo-lot-trois-restaurants.mp4 (brut m-lot, ou M_BRUT=m-lot-repetition), à vitesse modérée
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const V = join(fileURLToPath(new URL('.', import.meta.url)), 'videos');
const TENUE = 1.6, TENUE_FIN = 2.6, VITESSE = 1.3, FONDU = 0.5;
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', '-an'];
const v = (n) => join(V, n + '.mp4');
function ff(args) { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(r.stderr.slice(-1500)); return r.stderr; }
const duree = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);
function raccourcir(entree, sortie, vitesse = VITESSE) {
  const f = v(entree), d = duree(f);
  const log = ff(['-i', f, '-vf', 'freezedetect=n=0.002:d=1.0', '-map', '0:v', '-f', 'null', '-']);
  const debuts = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1]), fins = [...log.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => +m[1]);
  const coupes = [];
  debuts.forEach((a, i) => { const b = fins[i] ?? d; const g = b >= d - 0.05 ? TENUE_FIN : TENUE; if (b - a > g + 0.1) coupes.push([a + g, b]); });
  // Temps de lecture notés par le script (cartons, légendes) : jamais coupés
  const fic = join(V, entree + '.garder.json');
  const proteges = existsSync(fic) ? JSON.parse(readFileSync(fic, 'utf8')) : [];
  for (const [pa, pb] of proteges) {
    for (let i = coupes.length - 1; i >= 0; i--) {
      const [a, b] = coupes[i];
      if (pb <= a || pa >= b) continue;
      const morceaux = [[a, Math.min(b, pa)], [Math.max(a, pb), b]].filter(([x, y]) => y - x > 0.3);
      coupes.splice(i, 1, ...morceaux);
    }
  }
  coupes.sort((x, y) => x[0] - y[0]);
  const garder = []; let t = 0;
  for (const [a, b] of coupes) { if (a > t) garder.push([t, a]); t = b; }
  if (t < d - 0.05) garder.push([t, d]);
  const sel = garder.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+');
  ff(['-i', f, '-vf', `select='${sel}',setpts=N/(${30 * vitesse})/TB,fps=30,scale=1920:1080`, ...ENC, v(sortie)]);
  const n = duree(v(sortie)); console.log(`${entree} : ${d.toFixed(1)} s -> ${n.toFixed(1)} s`); return n;
}
const films = [['q1-quartier', 'demo-livraison-de-quartier'], ['q2-lot', 'demo-dispatch-par-lot']];
const durees = [];
for (const [brut, film] of films) {
  const n = raccourcir(brut, brut + '-monte'); durees.push(n);
  ff(['-i', v(brut + '-monte'), '-vf', `fade=t=in:st=0:d=0.4,fade=t=out:st=${(n - 0.8).toFixed(2)}:d=0.8`, ...ENC, v(film)]);
}
const off = durees[0] - FONDU, total = off + durees[1];
ff(['-i', v('q1-quartier-monte'), '-i', v('q2-lot-monte'), '-filter_complex',
  `[0:v][1:v]xfade=transition=fade:duration=${FONDU}:offset=${off.toFixed(3)}[x];[x]fade=t=out:st=${(total - 1).toFixed(2)}:d=1[o]`, '-map', '[o]', ...ENC, v('demo-quartier-et-lot')]);
console.log('Complète :', duree(v('demo-quartier-et-lot')).toFixed(1), 's');

// Vidéo 3 : vitesse réelle (1x), temps de lecture protégés, pour que le jury suive chaque étape
const brut3 = process.env.M_BRUT || 'm-lot';
const n3 = raccourcir(brut3, 'm-lot-monte', 1.0);
ff(['-i', v('m-lot-monte'), '-vf', `fade=t=in:st=0:d=0.4,fade=t=out:st=${(n3 - 0.8).toFixed(2)}:d=0.8`, ...ENC, v('demo-lot-trois-restaurants')]);
