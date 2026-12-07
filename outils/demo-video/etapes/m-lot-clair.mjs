// Vidéo 3 (version pédagogique) · Dispatch par lot, trois restaurants. Chapitres numérotés : qui commence, qui fait quoi,
// et les deux remises bien distinctes : restaurant -> coursier (collecte, code de l'étiquette) puis coursier -> cliente
// (remise, QR). Les temps de lecture sont notés dans videos/<nom>.garder.json pour que le montage ne les coupe pas.
// Préalable : node etapes/m-preparer.mjs [repetition] puis enchaîner etapes/m-connexions.mjs etapes/m-lot.mjs
import { carton, masquerBandeau, naviguer, pageResponsable, tenir } from './commun.mjs';
import { RESTOS, codeCollecteChez } from './m-preparer.mjs';
import { CLIENTS, FICHIER_NOMS } from './m-connexions.mjs';
import { lotKarim } from './q-codes.mjs';
import { capterQrAffiche } from './q-camera.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VIDEOS } from '../pilote.mjs';
import { appel, connexion } from '../pilote.mjs';

const scene = (s, o) => s.eval(`studio.scene(${JSON.stringify({ fondu: true, ...o })})`);
const cliquerSiPresent = async (s, a, t, o = {}) => { if (await s.position(a, t, o)) { await s.clic(a, t, o); return true; } return false; };
const montrer = (s, a, texte, bloc = 'center') => s.evalDans(a, `(() => { const t = ${JSON.stringify(texte)};
  const el = [...document.querySelectorAll('body *')].filter((e) => e.children.length < 3 && (e.innerText || '').trim().startsWith(t) && e.getBoundingClientRect().height > 0).pop();
  if (el) el.scrollIntoView({ block: '${bloc}', behavior: 'smooth' }); return !!el; })()`);

/** Une cliente commande un plat, en livraison privée (choix par défaut). */
async function commander(s, a, resto, { lent }) {
  await s.clic(a, `${resto.nom}, Restaurant`);
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position(a, 'Ajouter ' + resto.article, { exact: true })), 'menu ' + resto.nom, 15000));
  await tenir(lent ? 1000 : 500);
  await s.clic(a, 'Ajouter ' + resto.article, { exact: true }); await tenir(lent ? 800 : 500);
  await s.clic(a, 'Voir le panier'); await tenir(lent ? 1300 : 900);
  await s.enCoulisse(() => tenir(1200)); // devis
  if (lent) { await montrer(s, a, 'Mode de livraison', 'start'); await tenir(2600); }
  await s.clic(a, 'css:[aria-label^="Commander, total"]');
  await s.enCoulisse(() => s.attendre(async () => (await s.texte(a)).includes('Commande envoyée au commerce'), 'commande envoyée', 15000));
  await tenir(lent ? 1200 : 600);
}
/** Le restaurant accepte la commande entrante (10 min de préparation). */
async function accepter(s, a) {
  await s.enCoulisse(() => s.attendreTexte(a, 'Nouvelle commande', 20000));
  await s.clic(a, '10 min', { exact: true }); await tenir(400);
  await s.clic(a, 'Accepter · 10 min');
  await s.enCoulisse(() => tenir(1500));
}
/** Ouvre la commande « Acceptée » de la cliente et lance la préparation. */
async function lancerPreparation(s, a, prenom) {
  await s.clic(a, 'css:[aria-label^="En cuisine, "]'); await tenir(700);
  await s.clic(a, `css:[aria-label$="de ${prenom}, Acceptée"]`);
  await s.enCoulisse(() => s.attendreTexte(a, 'Commencer la préparation', 15000));
  await tenir(400);
  await s.clic(a, 'Commencer la préparation', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position(a, 'Commande prête', { exact: true })), 'bouton prête', 15000));
}
/** « Commande prête » + glissement : l'étiquette avec le code de collecte s'affiche. */
async function declarerPrete(s, a) {
  await s.clic(a, 'Commande prête', { exact: true }); await tenir(500);
  await s.glisser(a, 'Glisser : commande prête', 360);
  await s.enCoulisse(() => s.attendreTexte(a, 'CODE DE REMISE AU LIVREUR', 15000));
}
/** Attend hors champ que le trajet simulé soit terminé (bandeau « Vous êtes arrivé », bouton de simulation revenu). */
async function attendreArrivee(s, bouton) {
  await s.enCoulisse(async () => {
    await tenir(2500);
    await s.attendre(async () => (await s.texte('coursier')).includes('Vous êtes arrivé')
      && !!(await s.position('coursier', bouton, { exact: true })), 'arrivée du coursier', 200000);
    await s.eval('studio.actif("coursier")');
    await tenir(700);
  });
}


/** Moments à garder entiers au montage (secondes du film). */
const GARDER = [];
const tFilm = (s) => s.enregistrement.temps();
/** Pause de lecture : protégée au montage (la légende reste affichée tout ce temps). */
async function lire(s, ms) { const a = tFilm(s); await tenir(ms); GARDER.push([a, tFilm(s)]); }
/** Carton de chapitre : titre, sous-titre et lignes « qui fait quoi », barre de progression. */
async function chapitre(s, { numero, titre, sousTitre, etapes }, duree = 7000) {
  const a = tFilm(s);
  await s.eval(`studio.carton(${JSON.stringify({ numero, titre, sousTitre, etapes, pas: 520, duree })})`);
  await tenir(duree);
  await s.eval('studio.cacherCarton()');
  await tenir(600);
  GARDER.push([a, tFilm(s)]);
}

export default async (s, o, args = []) => {
  const repet = args[0] === 'repetition';
  const nomFilm = repet ? 'm-lot-repetition' : 'm-lot';
  const N = JSON.parse(readFileSync(FICHIER_NOMS, 'utf8'));
  const acteurDuResto = Object.fromEntries(RESTOS.map((r) => [r.nom, r.acteur]));
  const acteurDuPrenom = Object.fromEntries(CLIENTS.map((c) => [N[c], c]));
  const [R1, R2, R3] = RESTOS;

  await s.scene({ num: 'Dispatch par lot', titre: 'Trois restaurants, un coursier, le chemin optimal', acteurs: ['client', 'client2'], actif: 'client',
    noms: { ...N, ...Object.fromEntries(RESTOS.map((r) => [r.acteur, r.nom])) } });
  for (const a of [...CLIENTS, ...RESTOS.map((r) => r.acteur), 'coursier']) {
    await naviguer(s, a, a.startsWith('partenaire') ? '/partenaire' : '/'); await masquerBandeau(s, a);
  }
  for (const a of CLIENTS) await s.evalDans(a, 'window.scrollTo(0, 0)');
  await s.attendre(async () => !!(await s.position('client', `${R1.nom}, Restaurant`)), 'accueil client', 15000);
  await s.legende(`${N.client} ouvre l’application et choisit ${R1.nom}`, 'client');

  await s.demarrer(nomFilm);
  await chapitre(s, { numero: 'Dispatch par lot · démonstration', titre: 'Trois restaurants, un seul coursier', sousTitre: 'Qui fait quoi, dans l’ordre',
    etapes: [{ acteur: 'client', texte: `1. Trois clientes commandent, chacune chez un restaurant différent` },
      { acteur: 'partenaire', texte: '2. Chaque restaurant accepte, prépare et déclare le colis prêt' },
      { acteur: 'responsable', texte: '3. Le dispatch regroupe les 3 commandes en UN lot et calcule le chemin le plus court' },
      { acteur: 'coursier', texte: '4. Karim va chercher les 3 colis : chaque restaurant lui remet son colis' },
      { acteur: 'client', texte: '5. Karim livre les 3 clientes : chacune reçoit sa commande en montrant son QR' }] }, 9000);

  // ---------------------------------------------------------------- 1. Les clientes commandent
  await chapitre(s, { numero: 'Étape 1 sur 5', titre: 'Les clientes commandent', sousTitre: 'Tout commence côté client : trois commandes indépendantes',
    etapes: [{ acteur: 'client', texte: `${N.client} commande une pizza chez ${R1.nom}` },
      { acteur: 'client2', texte: `${N.client2} commande un couscous chez ${R2.nom}` },
      { acteur: 'client3', texte: `${N.client3} commande un makloub chez ${R3.nom}` },
      { acteur: 'client', texte: 'Livraison privée : elles ne se connaissent pas, aucune ne fait d’effort particulier' }] });
  await s.legende(`${N.client} commande une pizza chez ${R1.nom}, en livraison privée`, 'client');
  await commander(s, 'client', R1, { lent: true });
  await s.legende(`Commande de ${N.client} envoyée à ${R1.nom}`, 'client'); await lire(s, 2600);
  await s.legende(`En même temps, ${N.client2} commande un couscous chez ${R2.nom}`, 'client2');
  await commander(s, 'client2', R2, { lent: false });
  await lire(s, 1800);
  await s.enCoulisse(() => scene(s, { acteurs: ['client3', 'partenaire'], actif: 'client3' }));
  await s.legende(`Et ${N.client3} commande un makloub chez ${R3.nom}`, 'client3');
  await commander(s, 'client3', R3, { lent: false });
  await lire(s, 1800);

  // ---------------------------------------------------------------- 2. Les restaurants
  await chapitre(s, { numero: 'Étape 2 sur 5', titre: 'Les restaurants acceptent et préparent', sousTitre: 'Chaque restaurant ne voit que SA commande',
    etapes: [{ acteur: 'partenaire', texte: 'Il accepte la commande et annonce un temps de préparation' },
      { acteur: 'partenaire', texte: 'Il prépare puis glisse « commande prête »' },
      { acteur: 'partenaire', texte: 'Une étiquette s’affiche avec un CODE : il la colle sur le sac' },
      { acteur: 'coursier', texte: 'Ce code servira à prouver que le bon coursier a pris le bon colis' }] });
  await s.legende(`${R1.nom} reçoit la commande de ${N.client} : il l’accepte (10 min)`, 'partenaire');
  await accepter(s, 'partenaire');
  await lire(s, 1200);
  await s.enCoulisse(() => scene(s, { acteurs: ['partenaire2', 'partenaire3'], actif: 'partenaire2' }));
  await s.legende(`${R2.nom} accepte la commande de ${N.client2}`, 'partenaire2');
  await accepter(s, 'partenaire2');
  await s.eval('studio.actif("partenaire3")');
  await s.legende(`${R3.nom} accepte la commande de ${N.client3}`, 'partenaire3');
  await accepter(s, 'partenaire3');
  await lire(s, 1200);
  await s.enCoulisse(async () => {
    for (const a of ['partenaire2', 'partenaire3']) await s.clic(a, 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 1200 }).catch(() => {});
    await lancerPreparation(s, 'partenaire3', N.client3);
    await lancerPreparation(s, 'partenaire2', N.client2);
    await scene(s, { acteurs: ['partenaire', 'partenaire2'], actif: 'partenaire' });
    await s.clic('partenaire', 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 1200 }).catch(() => {});
  });
  await s.legende(`${R1.nom} lance la préparation`, 'partenaire');
  await lancerPreparation(s, 'partenaire', N.client);
  await tenir(600);
  // Les trois colis prêts à quelques secondes d'intervalle (fenêtre de regroupement du dispatch : 30 s)
  await s.legende(`Pizza prête : ${R1.nom} glisse « commande prête »`, 'partenaire');
  await declarerPrete(s, 'partenaire');
  await s.legende(`L’étiquette de ${R1.nom} affiche le code de collecte (à coller sur le sac)`, 'partenaire');
  await lire(s, 2200);
  await s.eval('studio.actif("partenaire2")');
  await s.legende(`${R2.nom} : couscous prêt, étiquette et code`, 'partenaire2');
  await declarerPrete(s, 'partenaire2'); await lire(s, 1200);
  await s.enCoulisse(() => scene(s, { acteurs: ['partenaire3', 'coursier'], actif: 'partenaire3' }));
  await s.legende(`${R3.nom} : makloub prêt. Les 3 colis attendent un coursier`, 'partenaire3');
  await declarerPrete(s, 'partenaire3'); await lire(s, 1600);

  // ---------------------------------------------------------------- 3. Le dispatch forme le lot
  await s.enCoulisse(async () => { await naviguer(s, 'coursier', '/'); await s.attendreTexte('coursier', 'Accepter la course', 45000); });
  const offre = await s.enCoulisse(async () => (await appel(await connexion('karim.bouaziz@livreur.fleetpulse.tn'), 'GET', '/api/livreur/offres'))[0]);
  if (offre.nbCommandes !== 3) throw new Error(`offre de ${offre.nbCommandes} commande(s) au lieu de 3`);
  await chapitre(s, { numero: 'Étape 3 sur 5', titre: 'Le dispatch forme UN lot', sousTitre: 'Automatique : personne n’intervient',
    etapes: [{ acteur: 'responsable', texte: '3 commandes prêtes au même moment, dans la même zone' },
      { acteur: 'responsable', texte: 'Un seul trajet est plus court que 3 courses séparées : on les regroupe' },
      { acteur: 'responsable', texte: `Le moteur IA calcule l’ordre des 6 arrêts le plus rapide (${offre.distanceKm.toLocaleString('fr-FR')} km, ${offre.dureeMinutes} min)` },
      { acteur: 'coursier', texte: 'UNE seule offre est envoyée au coursier le mieux placé : Karim, 60 s pour accepter' }] }, 7500);
  await s.eval('studio.actif("coursier")');
  await s.legende('Karim reçoit UNE offre : 3 restaurants, 3 clientes', 'coursier');
  await lire(s, 2600);
  await montrer(s, 'coursier', offre.etapes[0].libelle.split(' — ')[0], 'center');
  await s.legende('Les 6 arrêts sont listés dans l’ordre à suivre', 'coursier');
  await lire(s, 3200);
  await s.legende('Karim accepte le lot', 'coursier');
  await s.clic('coursier', 'Accepter la course', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Tournée groupée', 15000));
  const lot = await s.enCoulisse(() => lotKarim());
  const nom = (e) => e.libelle.split(' — ')[0].trim();
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['coursier', 'responsable'], actif: 'responsable' });
    await pageResponsable(s, '/dispatch', 'Relancer le dispatch');
    await s.attendre(() => s.evalDans('responsable', `[...document.querySelectorAll('h2')].some((h) => h.textContent.trim() === 'Lots et tournées')`), 'section des lots', 20000);
    await tenir(1500);
  });
  await s.legende('Back-office : le responsable voit le lot accepté par Karim (3 commandes, 3 restaurants)', 'responsable');
  await s.evalDans('responsable', `[...document.querySelectorAll('h2')].find((h) => h.textContent.trim() === 'Lots et tournées').scrollIntoView({ block: 'start', behavior: 'smooth' })`);
  await lire(s, 4200);

  // Le chemin complet, arrêt par arrêt
  const parType = { COLLECTE: 0, LIVRAISON: 0 };
  const lignes = lot.etapes.map((e, i) => {
    const n = ++parType[e.type];
    return e.type === 'COLLECTE'
      ? { acteur: acteurDuResto[nom(e)], texte: `Arrêt ${i + 1} · collecte ${n}/3 chez ${nom(e)} : le restaurant remet le colis à Karim` }
      : { acteur: acteurDuPrenom[nom(e)], texte: `Arrêt ${i + 1} · livraison ${n}/3 chez ${nom(e)} : Karim remet la commande` };
  });
  await chapitre(s, { numero: 'Le chemin complet de Karim', titre: `6 arrêts, ${lot.distanceKm.toLocaleString('fr-FR')} km au total`, sousTitre: 'D’abord les 3 restaurants, puis les 3 clientes : l’ordre le plus court', etapes: lignes }, 10000);

  // ---------------------------------------------------------------- 4 et 5. La tournée
  let precedent = 'sa position';
  let collectes = 0, livraisons = 0;
  for (const [i, e] of lot.etapes.entries()) {
    const collecte = e.type === 'COLLECTE';
    const lieu = nom(e);
    const autre = collecte ? acteurDuResto[lieu] : acteurDuPrenom[lieu];
    if (collecte && collectes === 0) {
      await chapitre(s, { numero: 'Étape 4 sur 5', titre: 'La collecte : le restaurant remet le colis au coursier', sousTitre: 'Même déroulé dans chaque restaurant',
        etapes: [{ acteur: 'coursier', texte: 'Karim roule jusqu’au restaurant (trajet simulé sur sa carte)' },
          { acteur: 'partenaire', texte: 'Le restaurant lui tend le sac avec l’étiquette et son code' },
          { acteur: 'coursier', texte: 'Karim saisit ce code dans son application' },
          { acteur: 'responsable', texte: 'Le serveur vérifie : bon colis, bon coursier → colis à bord' }] }, 7500);
    }
    if (!collecte && livraisons === 0) {
      await chapitre(s, { numero: 'Étape 5 sur 5', titre: 'La remise : le coursier remet la commande à la cliente', sousTitre: 'Même déroulé chez chaque cliente',
        etapes: [{ acteur: 'coursier', texte: 'Karim roule jusqu’à la cliente ; la remise n’est possible qu’à son arrivée' },
          { acteur: 'client', texte: 'La cliente affiche son QR de remise sur son téléphone' },
          { acteur: 'coursier', texte: 'Karim scanne le QR et encaisse le montant exact' },
          { acteur: 'client', texte: 'Commande « livrée » des deux côtés' }] }, 7500);
    }
    const rang = collecte ? ++collectes : ++livraisons;
    const titreArret = `Arrêt ${i + 1}/6 · ${collecte ? 'collecte' : 'livraison'} ${rang}/3`;
    await s.enCoulisse(async () => {
      await scene(s, { acteurs: [autre, 'coursier'], actif: 'coursier' });
      await masquerBandeau(s, autre);
      await cliquerSiPresent(s, 'coursier', 'Retour aux missions', { exact: true }); await tenir(900);
    });
    await s.clic('coursier', `css:[aria-label^="Mission ${e.codeSuivi}"]`);
    await s.enCoulisse(() => s.attendreTexte('coursier', collecte ? 'Récupérer la commande' : 'Scanner le QR du client', 15000));
    await tenir(400);
    await cliquerSiPresent(s, 'coursier', 'Voir tout le trajet', { exact: true });
    await tenir(800);
    if (i === 0) {
      await s.legende(`Carte de Karim : les arrêts sont numérotés, le n° 1 est ${lieu}`, 'coursier');
      await lire(s, 3400);
    } else if (!collecte && livraisons === 1) {
      await s.legende('Colis à bord : les adresses des clientes apparaissent, numérotées 4, 5, 6', 'coursier');
      await lire(s, 3200);
    }
    const bouton = collecte ? 'Simuler le trajet vers le commerce' : 'Simuler le trajet vers le client';
    await s.legende(`${titreArret} : Karim part de ${precedent} vers ${lieu}`, 'coursier');
    await cliquerSiPresent(s, 'coursier', bouton, { exact: true });
    await lire(s, 2800);
    if (!collecte) {
      await s.enCoulisse(async () => {
        if (!(await s.position(autre, 'Afficher mon QR de remise', { exact: true }))) {
          await naviguer(s, autre, '/'); await tenir(1200);
          await s.clic(autre, 'Suivre', { exact: true }); await tenir(1800);
        }
        await s.eval(`studio.actif(${JSON.stringify(autre)})`);
      });
      await s.legende(`${lieu} voit Karim arriver en direct sur sa carte`, autre);
      await lire(s, 2400);
    }
    await attendreArrivee(s, bouton);
    if (collecte) {
      const code = await s.enCoulisse(() => codeCollecteChez(RESTOS.find((r) => r.nom === lieu).email, e.commandeId));
      await s.legende(`Karim est arrivé chez ${lieu} (0 m)`, 'coursier');
      await lire(s, 1800);
      await s.eval(`studio.actif(${JSON.stringify(autre)})`);
      await s.legende(`${lieu} remet le sac à Karim : code ${code} sur l’étiquette`, autre);
      await lire(s, 2800);
      await s.eval('studio.actif("coursier")');
      await s.legende(`Karim saisit le code ${code} : le serveur vérifie que c’est le bon colis`, 'coursier');
      await s.clic('coursier', 'Saisir le code imprimé manuellement', { exact: true }); await tenir(400);
      await s.saisir('coursier', 'Code imprimé sous le QR', code, { lent: 110 }); await tenir(500);
      await s.glisser('coursier', 'Glisser : colis récupéré', 340);
      await s.enCoulisse(() => s.attendreTexte('coursier', 'Scanner le QR du client', 15000));
      await tenir(400);
      await s.legende(`Collecte ${rang}/3 réussie : le colis de ${lieu} est à bord`, 'coursier');
      await lire(s, 2200);
    } else {
      await s.legende(`Karim est arrivé chez ${lieu} (0 m) : la remise peut commencer`, 'coursier');
      await lire(s, 2200);
      await s.legende(`${lieu} ouvre sa commande et affiche son QR de remise`, autre);
      const qrCapte = capterQrAffiche(s);
      await s.clic(autre, 'Afficher mon QR de remise', { exact: true });
      await s.enCoulisse(() => qrCapte());
      await lire(s, 2400);
      await s.legende(`Karim scanne le QR de ${lieu} et encaisse le montant exact`, 'coursier');
      await s.clic('coursier', 'Scanner le QR du client', {});
      await s.enCoulisse(async () => { await tenir(1200); await cliquerSiPresent(s, 'coursier', 'Autoriser la caméra', { exact: true }); });
      await s.enCoulisse(() => s.attendreTexte('coursier', 'Livraison confirmée', 25000));
      await s.legende(`Côté Karim : « Livraison confirmée »`, 'coursier');
      await lire(s, 2000);
      await s.enCoulisse(() => s.attendre(async () => /livrée/i.test(await s.texte(autre)), 'commande livrée côté cliente', 15000).catch(() => {}));
      await s.eval(`studio.actif(${JSON.stringify(autre)})`);
      await s.legende(`Côté ${lieu} : « Commande livrée ». Livraison ${rang}/3 terminée${rang < 3 ? '' : ', tournée finie'}`, autre);
      await lire(s, 2600);
    }
    precedent = collecte ? lieu : 'chez ' + lieu;
  }

  // ---------------------------------------------------------------- Bilan
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['responsable'], actif: 'responsable' });
    await pageResponsable(s, '/commandes', 'Commandes');
    await tenir(1500);
  });
  await s.legende('Back-office : les 3 commandes sont livrées', 'responsable');
  await s.evalDans('responsable', 'window.scrollBy({ top: 240, behavior: "smooth" })');
  await lire(s, 3000);
  await chapitre(s, { numero: 'Résultat', titre: '3 restaurants, 3 clientes, 1 coursier, 1 trajet', sousTitre: 'Le dispatch par lot évite 3 courses séparées',
    etapes: [{ acteur: 'client', texte: 'Les clientes n’ont rien fait de plus : commande normale, QR à la remise' },
      { acteur: 'partenaire', texte: 'Chaque restaurant a remis son colis contre un code vérifié' },
      { acteur: 'coursier', texte: `Karim a suivi le chemin le plus court : ${lot.distanceKm.toLocaleString('fr-FR')} km pour 3 commandes` },
      { acteur: 'responsable', texte: 'Le responsable a tout suivi en direct dans le back-office' }] }, 8000);
  const r = await s.arreter();
  writeFileSync(join(VIDEOS, nomFilm + '.garder.json'), JSON.stringify(GARDER.map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)])));
  return r;
};
