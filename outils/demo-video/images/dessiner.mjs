// Dessine les visuels produits de la pâtisserie (illustrations, pas des photos) : node executer.mjs images/dessiner.mjs
import { writeFileSync } from 'node:fs';
const code = String.raw`(async () => {
  const W = 800, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  const fond = (c1, c2) => { const d = g.createLinearGradient(0, 0, W, W); d.addColorStop(0, c1); d.addColorStop(1, c2); g.fillStyle = d; g.fillRect(0, 0, W, W); };
  const assiette = () => {
    g.save(); g.shadowColor = 'rgba(80,50,20,.28)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
    g.fillStyle = '#fbfaf7'; g.beginPath(); g.ellipse(400, 430, 330, 300, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = '#ece6da'; g.lineWidth = 6; g.beginPath(); g.ellipse(400, 430, 270, 240, 0, 0, Math.PI * 2); g.stroke();
  };
  const sucre = (x, y, r, n) => { g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, d = Math.random() * r;
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55, 1.6 + Math.random() * 2.2, 0, Math.PI * 2); g.fill(); } };
  const images = {};
  // Cornes de gazelle : croissants dorés saupoudrés de sucre glace
  fond('#f6e7cf', '#e9c99b'); assiette();
  const corne = (x, y, rot, s) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    g.shadowColor = 'rgba(90,55,15,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    const d = g.createLinearGradient(0, -60, 0, 50); d.addColorStop(0, '#f3d9a4'); d.addColorStop(.6, '#dcae62'); d.addColorStop(1, '#b9853e'); g.fillStyle = d;
    g.beginPath(); g.moveTo(-125, 10); g.quadraticCurveTo(0, -170, 125, 10); g.quadraticCurveTo(0, -55, -125, 10); g.closePath(); g.fill();
    g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-75, -38); g.quadraticCurveTo(0, -105, 75, -38); g.stroke();
    g.strokeStyle = 'rgba(150,95,30,.35)'; g.lineWidth = 3; 
    sucre(0, -52, 85, 200); g.restore(); };
  corne(290, 360, -.4, .85); corne(510, 350, .35, .85); corne(400, 500, 0, .95); corne(275, 590, -.2, .75); corne(530, 590, .25, .75);
  images.cornes = c.toDataURL('image/jpeg', .9);
  // Millefeuille : feuilletage, crème pâtissière, glaçage blanc marbré de chocolat
  fond('#f3e6d8', '#dcc3a8'); assiette();
  const x0 = 210, w = 380; let y = 300;
  g.save(); g.shadowColor = 'rgba(70,40,10,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 12; g.fillStyle = '#c8924a'; g.fillRect(x0, y, w, 250); g.restore();
  const couche = (h, c1, c2, stries) => { const d = g.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, c1); d.addColorStop(1, c2); g.fillStyle = d; g.fillRect(x0, y, w, h);
    if (stries) { g.strokeStyle = 'rgba(120,70,20,.35)'; g.lineWidth = 2; for (let i = 6; i < h; i += 7) { g.beginPath(); g.moveTo(x0, y + i); for (let x = x0; x <= x0 + w; x += 20) g.lineTo(x, y + i + Math.sin(x / 9) * 1.6); g.stroke(); } }
    y += h; };
  y = 300; couche(28, '#ffffff', '#f4efe6'); 
  g.strokeStyle = '#5b3a1e'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x0 + 30 + i * 64, 302); g.lineTo(x0 + 30 + i * 64, 326); g.stroke(); }
  couche(46, '#e7b86d', '#c68b3f', true); couche(40, '#fff3cf', '#f6dd9a'); couche(46, '#e3b064', '#bf8238', true); couche(40, '#fff3cf', '#f6dd9a'); couche(48, '#dda65a', '#b57731', true);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0, 300, 10, 248);
  images.millefeuille = c.toDataURL('image/jpeg', .9);
  return images;
})()`;
export default async (s) => {
  const r = await s.eval(code);
  for (const [nom, url] of Object.entries(r)) writeFileSync(new URL(`./${nom}.jpg`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
  return Object.keys(r);
};
