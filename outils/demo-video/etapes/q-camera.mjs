// Caméra simulée du Chrome du studio : un fichier Y4M montrant le QR de remise que la cliente affiche.
// Chrome relit le fichier à chaque ouverture de la caméra : on l'écrit juste avant que le coursier scanne.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { appel, connexion } from '../pilote.mjs';
const require = createRequire(new URL('../../../mobile/package.json', import.meta.url));
const QRCode = require('qrcode');
export const CAMERA = fileURLToPath(new URL('../../../.tmp/qr-camera.y4m', import.meta.url));
const PNG = fileURLToPath(new URL('../../../.tmp/qr-camera.png', import.meta.url));
export async function cameraQr(contenu) {
  await QRCode.toFile(PNG, contenu, { width: 420, margin: 6 });
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-loop', '1', '-i', PNG, '-t', '2', '-r', '15',
    '-vf', 'scale=420:420,pad=640:480:110:30:white,format=yuv420p', '-f', 'yuv4mpegpipe', CAMERA]);
  return CAMERA;
}
/** QR de remise de la commande, lu avec le compte de la cliente. */
export async function cameraPourCommande(emailClient, commandeId) {
  const c = await connexion(emailClient);
  const qr = await appel(c, 'GET', `/api/commandes/${commandeId}/qr-remise`);
  return cameraQr(qr.contenuQr);
}
/**
 * Écoute les réponses « qr-remise » reçues par les applis du studio : la caméra simulée montrera exactement
 * le QR que la cliente affiche (un nouvel appel à l'API remplacerait ce QR). Renvoie une fonction d'attente.
 */
export function capterQrAffiche(s) {
  let requete = null, fini = false;
  const ecoute = (m) => {
    if (m.method === 'Network.responseReceived' && m.params.type !== 'Preflight' && m.params.response.status === 200
      && /json/.test(m.params.response.mimeType || '') && /\/api\/commandes\/\d+\/qr-remise/.test(m.params.response.url)) { requete = m.params.requestId; fini = false; }
    if (m.method === 'Network.loadingFinished' && m.params.requestId === requete) fini = true;
  };
  s.ecouteurs.push(ecoute);
  return async (delai = 15000) => {
    const fin = Date.now() + delai;
    while (!fini && Date.now() < fin) await new Promise((r) => setTimeout(r, 200));
    s.ecouteurs.splice(s.ecouteurs.indexOf(ecoute), 1);
    if (!fini) throw new Error('QR de remise non capté');
    const { body, base64Encoded } = await s.cdp('Network.getResponseBody', { requestId: requete });
    return cameraQr(JSON.parse(base64Encoded ? Buffer.from(body, 'base64').toString() : body).contenuQr);
  };
}
