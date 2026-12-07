// Parcours · Étape 2 (a) : Sana ajoute ses produits (photo + prix) puis ouvre sa boutique.
import { fileURLToPath } from 'node:url';
import { carton, marquerVisible, masquerBandeau, onglet, repetition, scene, televerser, tenir } from './commun.mjs';

const image = (n) => fileURLToPath(new URL(`../images/${n}.jpg`, import.meta.url));
const PRODUITS = [['Cornes de gazelle (6 pièces)', '9', 'cornes'], ['Millefeuille', '4,5', 'millefeuille']];

async function ajouter(s, [nom, prix, img], premier) {
  await s.clic('partenaire', 'Nouveau produit', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Enregistrer le produit', 10000));
  await tenir(700);
  await s.clic('partenaire', 'Ajouter une photo au produit', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Galerie ou fichier local', 10000));
  await tenir(premier ? 900 : 500);
  await televerser(s, 'partenaire', 'Importer un fichier image', image(img));
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Photo personnalisée active', 15000));
  await tenir(premier ? 1200 : 700);
  await s.saisir('partenaire', 'Nom du produit', nom, { lent: 35 }); await tenir(300);
  await s.saisir('partenaire', 'Prix en DT', prix, { lent: 120 }); await tenir(premier ? 1000 : 600);
  await s.clic('partenaire', 'Enregistrer le produit', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('partenaire')).includes('Enregistrer le produit'), 'produit enregistré', 15000));
  await tenir(1200);
}

export default async (s, o, [mode]) => {
  repetition(s, mode === 'repetition');
  await scene(s, { num: 'Étape 2 · Catalogue', titre: 'Le commerce prépare sa vitrine', acteurs: ['partenaire'], actif: 'partenaire', fondu: false });
  await masquerBandeau(s, 'partenaire');
  await s.legende('Sana découvre son espace commerce', 'partenaire');

  await s.demarrer('p2a-catalogue');
  await carton(s, { numero: 'Étape 2 · Catalogue et commande', titre: 'De la vitrine au panier', sousTitre: 'Le commerce publie ses produits, le client commande en espèces',
    etapes: [{ acteur: 'partenaire', texte: 'Sana ajoute ses pâtisseries avec photo et prix' }, { acteur: 'partenaire', texte: 'Elle ouvre sa boutique aux clients de la zone' },
      { acteur: 'client', texte: 'Yasmine place son adresse et commande' }] }, 3400);
  await tenir(1800);
  await s.legende('Catalogue : elle ajoute ses produits, avec photo et prix', 'partenaire');
  await onglet(s, 'partenaire', 'Catalogue');
  await tenir(1500);
  await ajouter(s, PRODUITS[0], true);
  await ajouter(s, PRODUITS[1], false);
  await tenir(1200);
  await s.legende('Boutique ouverte : les clients de la zone peuvent commander', 'partenaire');
  await onglet(s, 'partenaire', 'Commandes'); await tenir(1200);
  await marquerVisible(s, 'partenaire', '[role=switch][aria-label="Ouvrir ou fermer le commerce"]', 'interrupteur-boutique');
  await s.clic('partenaire', 'interrupteur-boutique', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => /Ouvert/.test(await s.texte('partenaire')), 'boutique ouverte', 10000));
  await tenir(3000);
  return { ...(await s.arreter()), texte: (await s.texte('partenaire')).slice(0, 300) };
};
