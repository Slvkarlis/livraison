// Codes utiles à la démo, lus par l'API (hors film) : collecte (étiquette du commerce) et remise (SMS au client, journal backend).
import { appel, connexion } from '../pilote.mjs';
import { readFileSync } from 'node:fs';
const JOURNAL = new URL('../../../.tmp/demo-backend.log', import.meta.url);
export async function codeCollecte(id) {
  const p = await connexion('chezamira@partenaire.fleetpulse.tn');
  return (await appel(p, 'GET', `/api/partenaire/commandes/${id}/etiquette`)).codeCollecte;
}
export async function lotKarim() {
  const k = await connexion('karim.bouaziz@livreur.fleetpulse.tn');
  return (await appel(k, 'GET', '/api/livreur/lots'))[0];
}
export function codeRemise(codeSuivi) {
  const l = readFileSync(JOURNAL, 'latin1').split(/\r?\n/).filter((x) => x.includes('code de remise') && x.includes(codeSuivi));
  return l.at(-1)?.match(/est (\d{6})/)?.[1] ?? null;
}
