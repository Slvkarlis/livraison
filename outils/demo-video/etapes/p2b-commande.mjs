// Parcours · Étape 2 (b) : Yasmine place son adresse sur la carte, choisit la pâtisserie et commande en espèces.
import { castParcours, deplacerCarte, masquerBandeau, repetition, scene, tenir } from './commun.mjs';

const TITRE = { num: 'Étape 2 · Commande', titre: 'Le client commande en quelques gestes' };

export default async (s, o, [mode]) => {
  repetition(s, mode === 'repetition' || mode === 'suite');
  const { sana } = castParcours();
  await scene(s, { ...TITRE, acteurs: ['client'], actif: 'client', fondu: false });
  await masquerBandeau(s, 'client'); await masquerBandeau(s, 'partenaire');
  await s.legende('Elle place son adresse de livraison sur la carte', 'client');
  const dejaAdresse = mode === 'suite';
  if (!dejaAdresse && !(await s.texte('client')).includes('Choisir sur la carte')) throw new Error('le client doit être sur l’écran « Où souhaitez-vous être livré ? »');

  await s.demarrer('p2b-commande');
  await tenir(1500);
  if (!dejaAdresse) {
  await s.clic('client', 'Choisir sur la carte', { dernier: true });
  await s.enCoulisse(() => s.attendreTexte('client', 'Confirmer cette adresse', 15000));
  await masquerBandeau(s, 'client');
  await tenir(2500);
  await deplacerCarte(s, 'client', '.leaflet-container, iframe', -40, 70);
  await tenir(2500);
  const adresse = await s.evalDans('client', `document.querySelector('input[aria-label="Adresse"]')?.value || ''`);
  if (!adresse.trim()) { await s.saisir('client', 'Adresse', 'Avenue de Paris, Tunis', { lent: 30 }); await tenir(600); }
  await s.clic('client', 'Confirmer cette adresse', { dernier: true });
  await s.enCoulisse(() => s.attendreTexte('client', 'Enregistrer l’adresse', 10000));
  await tenir(1300);
  await s.clic('client', 'Enregistrer l’adresse', { dernier: true });
  }
  await s.enCoulisse(() => s.attendre(async () => (await s.texte('client')).includes(sana.commerce), 'commerces de la zone', 20000));
  await masquerBandeau(s, 'client');
  await s.legende('Les commerces ouverts de sa zone s’affichent : elle choisit la pâtisserie', 'client');
  await tenir(2400);
  await s.clic('client', sana.commerce, { index: 0 });
  await s.enCoulisse(() => s.attendreTexte('client', 'Millefeuille', 15000));
  await tenir(1500);
  await s.legende('Elle ajoute des cornes de gazelle et un millefeuille au panier', 'client');
  await s.clic('client', 'Ajouter Cornes de gazelle (6 pièces)', { exact: true }); await tenir(1000);
  await s.clic('client', 'Ajouter Millefeuille', { exact: true }); await tenir(1200);
  await s.clic('client', 'Voir le panier', { dernier: true });
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position('client', 'css:[aria-label^="Commander, total"]').catch(() => null)), 'panier', 15000));
  await masquerBandeau(s, 'client');
  await s.legende('Panier : livraison privée par défaut, paiement en espèces, total avec frais', 'client');
  await tenir(3200);
  await s.clic('client', 'css:[aria-label^="Commander, total"]');
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('client')).includes('Commander, total'), 'commande envoyée', 15000).catch(() => {}));
  await tenir(1500);

  await scene(s, { ...TITRE, acteurs: ['partenaire'], actif: 'partenaire' });
  await s.legende('Commande envoyée : la pâtisserie reçoit l’alerte en direct', 'partenaire');
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Nouvelle commande', 20000));
  await tenir(3200);
  return { ...(await s.arreter()), client: (await s.texte('client')).slice(0, 200) };
};
