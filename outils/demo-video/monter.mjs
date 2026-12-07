// Post-production (ffmpeg) : raccourcit les temps morts, accélère légèrement, produit les films d'étape
// et la vidéo complète avec fondus enchaînés.
//   node monter.mjs            -> tout
// Réglages : TENUE (s) = durée max gardée pour une image immobile ; VITESSE = facteur d'accélération.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const V = join(fileURLToPath(new URL('.', import.meta.url)), 'videos');
const TENUE = 1.6, TENUE_FIN = 2.6, VITESSE = 1.3, FONDU = 0.5;
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', '-an'];

const ETAPES = [
  ['01-inscription', 'etape-1-inscription'], ['02-commande', 'etape-2-catalogue-commande'], ['03-preparation', 'etape-3-preparation'],
  ['04-dispatch', 'etape-4-dispatch'], ['05-collecte', 'etape-5-collecte'], ['06-livraison', 'etape-6-livraison'],
  ['07-avis', 'etape-7-avis-reclamation'], ['08-finance-complet', 'etape-8-finance'], ['09-pilotage', 'etape-9-pilotage'],
];

function ff(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr.slice(-1500));
  return r.stderr;
}
const duree = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);
const v = (n) => join(V, n + '.mp4');

/** Intervalles à garder : chaque image immobile est raccourcie à TENUE (TENUE_FIN pour la dernière). */
function intervalles(f) {
  const d = duree(f);
  const log = ff(['-i', f, '-vf', 'freezedetect=n=0.002:d=1.0', '-map', '0:v', '-f', 'null', '-']);
  const debuts = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => +m[1]);
  const fins = [...log.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => +m[1]);
  const coupes = [];
  debuts.forEach((a, i) => {
    const b = fins[i] ?? d;
    const garde = b >= d - 0.05 ? TENUE_FIN : TENUE;
    if (b - a > garde + 0.1) coupes.push([a + garde, b]);
  });
  const garder = []; let t = 0;
  for (const [a, b] of coupes) { if (a > t) garder.push([t, a]); t = b; }
  if (t < d - 0.05) garder.push([t, d]);
  return { d, garder, retire: coupes.reduce((s, [a, b]) => s + b - a, 0) };
}

function raccourcir(entree, sortie, vitesse = VITESSE) {
  const { d, garder, retire } = intervalles(v(entree));
  const sel = garder.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+');
  ff(['-i', v(entree), '-vf', `select='${sel}',setpts=N/(${30 * vitesse})/TB,fps=30,scale=1920:1080`, ...ENC, v(sortie)]);
  const n = duree(v(sortie));
  console.log(`${entree} : ${d.toFixed(1)} s -> ${n.toFixed(1)} s (immobile retiré ${retire.toFixed(1)} s)`);
  return n;
}

// Étape 8 : clip principal coupé avant le plan resté en chargement, puis le plan de fin « caisse à zéro ».
if (!existsSync(v('08-finance-complet'))) {
  ff(['-i', v('08-finance'), '-i', v('08b-caisse'), '-filter_complex',
    '[0:v]trim=0:13.4,setpts=PTS-STARTPTS[a];[1:v]trim=0.2,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1[o]', '-map', '[o]', ...ENC, v('08-finance-complet')]);
}

const durees = [raccourcir('00-titre', '00-titre-monte', 1)];
for (const [brut, film] of ETAPES) {
  const n = raccourcir(brut, brut + '-monte');
  // Film d'étape : court fondu d'entrée et fondu au noir.
  ff(['-i', v(brut + '-monte'), '-vf', `fade=t=in:st=0:d=0.4:color=white,fade=t=out:st=${(n - 0.8).toFixed(2)}:d=0.8`, ...ENC, v(film)]);
  durees.push(n);
}

// Vidéo complète : titre + 9 étapes, fondus enchaînés, fondu au noir final.
const clips = ['00-titre-monte', ...ETAPES.map(([b]) => b + '-monte')];
const entrees = clips.flatMap((c) => ['-i', v(c)]);
let graphe = '', prec = '[0:v]', decal = 0;
for (let i = 1; i < clips.length; i++) {
  decal += durees[i - 1] - FONDU;
  const sortie = i === clips.length - 1 ? '[x]' : `[v${i}]`;
  graphe += `${prec}[${i}:v]xfade=transition=fade:duration=${FONDU}:offset=${decal.toFixed(3)}${sortie};`;
  prec = sortie;
}
const total = decal + durees.at(-1);
graphe += `[x]fade=t=out:st=${(total - 1).toFixed(2)}:d=1[o]`;
ff([...entrees, '-filter_complex', graphe, '-map', '[o]', ...ENC, v('fleetpulse-parcours-complet')]);
console.log(`Vidéo complète : ${duree(v('fleetpulse-parcours-complet')).toFixed(1)} s`);
