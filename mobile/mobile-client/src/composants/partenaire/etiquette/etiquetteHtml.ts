import type { EtiquetteColis } from '@fleetpulse/shared';

/** Echappe le texte libre (prenom, nom du commerce...) avant de l'inserer dans le HTML imprime. */
export function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Étiquette thermique haute lisibilité (~10 x 10 cm) structurée comme un Pass Colis FleetPulse :
 * bandeau d'en-tête noir, bloc destinataire + nombre d'articles, QR encadré et code de collecte espacé.
 */
export function etiquetteHtml(etiquette: EtiquetteColis, qrSvg: string): string {
  const articles = `${etiquette.nbArticles} article${etiquette.nbArticles > 1 ? 's' : ''}`;
  const codeFormate = etiquette.codeCollecte.length === 6
    ? `${etiquette.codeCollecte.slice(0, 3)} ${etiquette.codeCollecte.slice(3)}`
    : etiquette.codeCollecte;
  const zone = etiquette.zoneNom ? ` · ${echapperHtml(etiquette.zoneNom)}` : '';

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Étiquette ${echapperHtml(etiquette.codeSuivi)}</title>
<style>
  @page { size: 100mm 100mm; margin: 4mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; margin: 0; color: #111; }
  .ticket { border: 2px solid #111; border-radius: 10px; overflow: hidden; }
  .entete { background: #111; color: #fff; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center; }
  .marque { font-size: 11px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; }
  .ref { font-family: monospace; font-size: 13px; font-weight: 900; background: #fff; color: #111; padding: 2px 7px; border-radius: 99px; }
  .trajet { display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-bottom: 1.5px dashed #111; text-align: left; }
  .client { font-size: 16px; font-weight: 900; }
  .meta { font-size: 11px; color: #333; margin-top: 1px; }
  .articles { border: 1.5px solid #111; border-radius: 8px; padding: 3px 8px; font-size: 12px; font-weight: 800; }
  .qr { text-align: center; padding: 6px 0 2px; }
  .qr svg { width: 46mm; height: 46mm; }
  .pied { border-top: 1.5px dashed #111; padding: 5px 8px; text-align: center; }
  .label { font-size: 9px; font-weight: 800; letter-spacing: 1px; color: #333; }
  .code { font-family: monospace; font-size: 23px; font-weight: 900; letter-spacing: 5px; margin-top: 2px; }
</style></head>
<body>
  <div class="ticket">
    <div class="entete">
      <span class="marque">${echapperHtml(etiquette.nomCommerce ?? 'FleetPulse')}</span>
      <span class="ref">${echapperHtml(etiquette.codeSuivi)}</span>
    </div>
    <div class="trajet">
      <div>
        <div class="client">${echapperHtml(etiquette.clientPrenom)}</div>
        <div class="meta">Destinataire${zone}</div>
      </div>
      <div class="articles">${articles}</div>
    </div>
    <div class="qr">${qrSvg}</div>
    <div class="pied">
      <div class="label">CODE DE COLLECTE LIVREUR</div>
      <div class="code">${echapperHtml(codeFormate)}</div>
    </div>
  </div>
</body></html>`;
}
