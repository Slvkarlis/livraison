// Étape 6 · Livraison : suivi en direct, puis remise au client avec encaissement espèces.
// À lancer après l'étape 5 (Karim a récupéré le colis, Hana est connectée).
import { readFile } from 'node:fs/promises';
import { carton, masquerBandeau, tenir } from './commun.mjs';

const JOURNAL = new URL('../../../.tmp/demo-backend.log', import.meta.url);

async function codeSms(commande) {
  const texte = await readFile(JOURNAL, 'latin1');
  const lignes = texte.split(/\r?\n/).filter((l) => l.includes('code de remise') && (!commande || l.includes(commande)));
  const m = lignes.at(-1)?.match(/est (\d{6})/);
  if (!m) throw new Error('code SMS introuvable dans le journal backend');
  return m[1];
}

export default async (s) => {
  await s.scene({ num: 'Étape 6 · Livraison', titre: 'Suivi en direct et remise au client', acteurs: ['client', 'coursier'], actif: 'client' });
  await masquerBandeau(s, 'client'); await masquerBandeau(s, 'coursier');
  const texteCoursier = await s.texte('coursier');
  const commande = (await s.texte('client')).match(/FP-[A-Z0-9]{8}-[A-Z0-9]{3}/)?.[0] || texteCoursier.match(/FP-[A-Z0-9]{8}-[A-Z0-9]{3}/)?.[0];
  const code = await codeSms(commande);
  if (!(await s.texte('coursier')).includes('Simuler le trajet vers le client')) {
    await s.clic('coursier', 'css:[aria-label^="Mission FP-"]');
    await s.attendreTexte('coursier', 'Simuler le trajet vers le client', 15000);
  }
  await masquerBandeau(s, 'coursier');

  await s.demarrer('06-livraison');
  await carton(s, { numero: 'Étape 6 · Livraison', titre: 'Suivi en direct et remise au client', sousTitre: 'Position du coursier, QR de remise, encaissement',
    etapes: [{ acteur: 'client', texte: 'Hana suit le coursier en direct' }, { acteur: 'coursier', texte: 'Karim roule vers l’adresse de livraison' },
      { acteur: 'coursier', texte: 'Remise validée par le code du client, espèces encaissées' }] });

  await s.legende('Hana ouvre le suivi de sa commande', 'client');
  await s.clic('client', 'Suivre', { exact: true });
  await tenir(2200);
  await s.legende('Karim roule vers Hana : sa position est envoyée en direct', 'coursier');
  await s.clic('coursier', 'Simuler le trajet vers le client', { exact: true });
  await tenir(6500);

  await s.legende('Arrivé : Hana affiche son QR de remise', 'client');
  await s.clic('client', 'Afficher mon QR de remise', { exact: true });
  await tenir(2600);

  await s.legende('Karim encaisse 22,000 DT et saisit le code reçu par SMS', 'coursier');
  await s.clic('coursier', 'Valider avec le code SMS du client', { exact: true });
  await tenir(800);
  await s.saisir('coursier', 'Code de remise', code, { lent: 140 });
  await tenir(900);
  await s.glisser('coursier', 'Glisser : commande livrée', 300);
  await s.enCoulisse(() => s.attendreTexte('coursier', 'ivrée', 15000));
  await s.legende('Commande livrée : le paiement à la livraison est enregistré', 'coursier');
  await tenir(1500);
  await s.eval('studio.actif("client")');
  await s.enCoulisse(() => s.attendreTexte('client', 'ivrée', 15000).catch(() => {}));
  await tenir(2800);
  return s.arreter();
};
