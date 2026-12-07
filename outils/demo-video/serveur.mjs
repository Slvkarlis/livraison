// Sert le studio de démonstration (http://localhost:8095/studio.html) et les vidéos produites.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const port = Number(process.env.PORT || 8095);

createServer(async (req, res) => {
  const chemin = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\\/])+/, '') || 'studio.html';
  if (chemin.includes('..')) { res.writeHead(400).end(); return; }
  try {
    const contenu = await readFile(join(racine, chemin));
    res.writeHead(200, { 'Content-Type': types[extname(chemin)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(contenu);
  } catch { res.writeHead(404).end('introuvable'); }
}).listen(port, () => console.log(`Studio : http://localhost:${port}/studio.html`));
