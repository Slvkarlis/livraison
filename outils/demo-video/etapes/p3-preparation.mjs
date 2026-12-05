// Parcours · Étape 3 : Sana accepte la commande, prépare, déclare le colis prêt ; Yasmine est prévenue en direct.
// node executer.mjs etapes/p3-preparation.mjs [repetition]
import { carton, masquerBandeau, repetition, tenir } from './commun.mjs';

const TITRE = { num: 'Étape 3 · Préparation', titre: 'Le commerce accepte et prépare' };
const actif = (s, a) => s.eval(`studio.actif(${JSON.stringify(a)})`);

export default async (s, o, [mode]) => {
  repetition(s, mode === 'repetition');
  await s.scene({ ...TITRE, acteurs: ['partenaire', 'client'], actif: 'partenaire' });
  await masquerBandeau(s, 'partenaire'); await masquerBandeau(s, 'client');
  if (!(await s.texte('partenaire')).includes('Nouvelle commande')) throw new Error('aucune nouvelle commande chez le partenaire');
  await s.legende('Une nouvelle commande arrive chez la pâtisserie', 'partenaire');

  await s.demarrer('p3-preparation');
  await carton(s, { numero: 'Étape 3 · Préparation', titre: 'Le commerce accepte et prépare', sousTitre: 'Chaque changement de statut est poussé au client',
    etapes: [{ acteur: 'partenaire', texte: 'Sana accepte et annonce son temps de préparation' }, { acteur: 'client', texte: 'Yasmine est prévenue en direct' },
      { acteur: 'partenaire', texte: 'Cuisine, puis « commande prête » d’un geste' }, { acteur: 'partenaire', texte: 'Étiquette du colis avec QR et code de collecte' }] }, 3400);

  await tenir(1800);
  await s.clic('partenaire', 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 2000 }).catch(() => {});
  await tenir(600);
  await s.clic('partenaire', '10 min', { exact: true }); await tenir(900);
  await s.clic('partenaire', 'Accepter · 10 min');
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position('partenaire', 'En cuisine, 1', { exact: true })), 'compteur en cuisine', 15000));
  await tenir(600);

  await actif(s, 'client');
  await s.legende('Yasmine est prévenue en direct : commande acceptée, heure de retrait estimée', 'client');
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('client')).includes('En attente du partenaire'), 'client prévenu', 15000).catch(() => {}));
  await masquerBandeau(s, 'client');
  await tenir(3400);

  await actif(s, 'partenaire');
  await s.legende('Elle lance la préparation en cuisine', 'partenaire');
  await s.clic('partenaire', 'En cuisine, 1', { exact: true });
  await s.enCoulisse(async () => {
    for (let i = 0; i < 4; i++) {
      if (await s.position('partenaire', 'css:[aria-label$=", Acceptée"]')) return;
      await tenir(1500); await s.clic('partenaire', 'En cuisine, 1', { exact: true }).catch(() => {});
    }
  });
  await tenir(800);
  await s.clic('partenaire', 'css:[aria-label$=", Acceptée"]');
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Commencer la préparation', 15000));
  await tenir(1000);
  await s.clic('partenaire', 'Commencer la préparation', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position('partenaire', 'Commande prête', { exact: true })), 'bouton prête', 15000));
  await tenir(1800);

  await s.legende('Le colis est prêt : elle le confirme d’un geste', 'partenaire');
  await s.clic('partenaire', 'Commande prête', { exact: true }); await tenir(1000);
  await s.glisser('partenaire', 'Glisser : commande prête', 360);
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'CODE DE REMISE AU LIVREUR', 15000));
  await tenir(800);

  await actif(s, 'client');
  await s.legende('Commande prête : Yasmine est prévenue, un livreur va être affecté', 'client');
  await masquerBandeau(s, 'client');
  await tenir(3400);

  await actif(s, 'partenaire');
  await s.legende('Étiquette du colis : QR et code de collecte pour le livreur', 'partenaire');
  await tenir(3800);
  return { ...(await s.arreter()), partenaire: (await s.texte('partenaire')).slice(0, 300), client: (await s.texte('client')).slice(0, 300) };
};
