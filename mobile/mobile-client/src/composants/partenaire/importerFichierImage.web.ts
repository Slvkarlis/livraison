export const EST_WEB_FICHIER = true;

/** Ouvre le sélecteur de fichier du navigateur et redimensionne l'image sur canvas (<= maxPx, JPEG/PNG léger). */
export function choisirFichierImageWeb(maxPx = 900): Promise<string | null> {
  return new Promise(resolve => {
    if (typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    let termine = false;
    const finir = (val: string | null) => {
      if (termine) return;
      termine = true;
      resolve(val);
    };
    input.onchange = () => {
      const fichier = input.files?.[0];
      if (!fichier) { finir(null); return; }
      const lecteur = new FileReader();
      lecteur.onerror = () => finir(null);
      lecteur.onload = () => {
        const resultat = typeof lecteur.result === 'string' ? lecteur.result : null;
        if (!resultat) { finir(null); return; }
        const img = new window.Image();
        img.onerror = () => finir(null);
        img.onload = () => {
          const ratio = Math.min(1, maxPx / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) { finir(resultat); return; }
          ctx.drawImage(img, 0, 0, w, h);
          const sortie = fichier.type === 'image/png' && w <= 512 ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.82);
          finir(sortie);
        };
        img.src = resultat;
      };
      lecteur.readAsDataURL(fichier);
    };
    input.click();
  });
}
