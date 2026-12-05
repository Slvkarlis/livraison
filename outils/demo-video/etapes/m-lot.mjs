// Vidéo 3 · Dispatch par lot, trois restaurants : trois clientes commandent en livraison privée chez trois restaurants
// différents ; le dispatch forme UN lot et calcule l'ordre optimal des 6 arrêts ; Karim suit ce chemin complet :
// chaque collecte et chaque remise se fait à l'arrivée (trajet simulé depuis l'arrêt précédent).
// Préalable : node etapes/m-preparer.mjs [repetition] puis enchaîner etapes/m-connexions.mjs etapes/m-lot.mjs
import { carton, masquerBandeau, naviguer, pageResponsable, tenir } from './commun.mjs';
import { RESTOS, codeCollecteChez } from './m-preparer.mjs';
import { CLIENTS, FICHIER_NOMS } from './m-connexions.mjs';
import { lotKarim } from './q-codes.mjs';
import { capterQrAffiche } from './q-camera.mjs';
import { readFileSync } from 'node:fs';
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

export default async (s, o, args = []) => {
  const repet = args[0] === 'repetition';
  const N = JSON.parse(readFileSync(FICHIER_NOMS, 'utf8'));
  const acteurDuResto = Object.fromEntries(RESTOS.map((r) => [r.nom, r.acteur]));
  const acteurDuPrenom = Object.fromEntries(CLIENTS.map((c) => [N[c], c]));

  await s.scene({ num: 'Dispatch par lot', titre: 'Trois restaurants, un coursier, le chemin optimal', acteurs: ['client', 'client2'], actif: 'client',
    noms: { ...N, ...Object.fromEntries(RESTOS.map((r) => [r.acteur, r.nom])) } });
  for (const a of [...CLIENTS, ...RESTOS.map((r) => r.acteur), 'coursier']) {
    await naviguer(s, a, a.startsWith('partenaire') ? '/partenaire' : '/'); await masquerBandeau(s, a);
  }
  for (const a of CLIENTS) await s.evalDans(a, 'window.scrollTo(0, 0)');
  await s.attendre(async () => !!(await s.position('client', `${RESTOS[0].nom}, Restaurant`)), 'accueil client', 15000);
  await s.legende(`${N.client} ouvre ${RESTOS[0].nom}`, 'client');

  await s.demarrer(repet ? 'm-lot-repetition' : 'm-lot');
  await carton(s, { numero: 'Dispatch par lot', titre: 'Trois restaurants, un coursier, le chemin optimal', sousTitre: 'Trois commandes privées chez trois restaurants voisins : le dispatch les confie à un seul coursier',
    etapes: [{ acteur: 'client', texte: `${N.client}, ${N.client2} et ${N.client3} commandent chacune chez un restaurant différent` },
      { acteur: 'partenaire', texte: 'Les trois restaurants acceptent puis déclarent les colis prêts' },
      { acteur: 'coursier', texte: 'Karim reçoit UNE offre : 6 arrêts dans l’ordre le plus rapide' },
      { acteur: 'responsable', texte: 'Le back-office voit le lot et son trajet optimisé' },
      { acteur: 'coursier', texte: 'Karim suit le chemin complet : chaque collecte et chaque remise à l’arrivée' }] }, 5200);

  // 1. Trois commandes privées, trois restaurants
  await s.legende(`${N.client} commande une pizza chez ${RESTOS[0].nom}, en livraison privée`, 'client');
  await commander(s, 'client', RESTOS[0], { lent: true });
  await s.legende(`Commande envoyée à ${RESTOS[0].nom}`, 'client'); await tenir(1600);
  await s.legende(`${N.client2} commande un couscous chez ${RESTOS[1].nom}`, 'client2');
  await commander(s, 'client2', RESTOS[1], { lent: false });
  await tenir(800);
  await s.enCoulisse(() => scene(s, { acteurs: ['client3', 'partenaire'], actif: 'client3' }));
  await s.legende(`${N.client3} commande un makloub chez ${RESTOS[2].nom}`, 'client3');
  await commander(s, 'client3', RESTOS[2], { lent: false });
  await tenir(800);

  // 2. Les restaurants acceptent et préparent
  await s.legende(`${RESTOS[0].nom} reçoit la commande de ${N.client} et l’accepte`, 'partenaire');
  await accepter(s, 'partenaire');
  await s.enCoulisse(() => scene(s, { acteurs: ['partenaire2', 'partenaire3'], actif: 'partenaire2' }));
  await s.legende(`${RESTOS[1].nom} et ${RESTOS[2].nom} acceptent aussi`, 'partenaire2');
  await accepter(s, 'partenaire2');
  await s.eval('studio.actif("partenaire3")');
  await accepter(s, 'partenaire3');
  // Hors champ : alertes masquées, préparation lancée chez les deux derniers (chaque iframe doit être visible pour agir)
  await s.enCoulisse(async () => {
    for (const a of ['partenaire2', 'partenaire3']) await s.clic(a, 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 1200 }).catch(() => {});
    await lancerPreparation(s, 'partenaire3', N.client3);
    await lancerPreparation(s, 'partenaire2', N.client2);
    await scene(s, { acteurs: ['partenaire', 'partenaire2'], actif: 'partenaire' });
    await s.clic('partenaire', 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 1200 }).catch(() => {});
  });
  await s.legende('Chaque restaurant lance la préparation', 'partenaire');
  await lancerPreparation(s, 'partenaire', N.client);
  await tenir(600);
  // Les trois colis prêts à quelques secondes d'intervalle (fenêtre de regroupement du dispatch : 30 s)
  await s.legende(`${RESTOS[0].nom} : colis prêt, l’étiquette porte le code de collecte`, 'partenaire');
  await declarerPrete(s, 'partenaire'); await tenir(900);
  await s.eval('studio.actif("partenaire2")');
  await s.legende(`${RESTOS[1].nom} : colis prêt`, 'partenaire2');
  await declarerPrete(s, 'partenaire2'); await tenir(700);
  await s.enCoulisse(() => scene(s, { acteurs: ['partenaire3', 'coursier'], actif: 'partenaire3' }));
  await s.legende(`${RESTOS[2].nom} : colis prêt, les trois commandes attendent un coursier`, 'partenaire3');
  await declarerPrete(s, 'partenaire3'); await tenir(900);

  // 3. Une seule offre : le lot de trois commandes et son chemin optimal
  await s.enCoulisse(async () => { await naviguer(s, 'coursier', '/'); await s.attendreTexte('coursier', 'Accepter la course', 45000); });
  const offre = await s.enCoulisse(async () => (await appel(await connexion('karim.bouaziz@livreur.fleetpulse.tn'), 'GET', '/api/livreur/offres'))[0]);
  if (offre.nbCommandes !== 3) throw new Error(`offre de ${offre.nbCommandes} commande(s) au lieu de 3`);
  await s.eval('studio.actif("coursier")');
  await tenir(500);
  await s.legende('Le dispatch propose UN lot à Karim : 3 restaurants, 3 clientes, 60 s pour accepter', 'coursier');
  await tenir(3400);
  await montrer(s, 'coursier', offre.etapes[0].libelle.split(' — ')[0], 'center');
  await s.legende(`Les 6 arrêts sont déjà classés dans l’ordre le plus rapide (${offre.distanceKm.toLocaleString('fr-FR')} km, ${offre.dureeMinutes} min)`, 'coursier');
  await tenir(4200);
  await s.clic('coursier', 'Accepter la course', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Tournée groupée', 15000));
  const lot = await s.enCoulisse(() => lotKarim());
  const nom = (e) => e.libelle.split(' — ')[0].trim();
  const ordre = lot.etapes.map((e, i) => `${i + 1} ${nom(e)}`);
  await tenir(500);
  await s.evalDans('coursier', `[...document.querySelectorAll('body *')].find((e) => (e.innerText || '').startsWith('Tournée groupée'))?.scrollIntoView({ block: 'start', behavior: 'smooth' })`);
  await s.legende(`Chemin complet : ${ordre.slice(0, 3).join(' → ')} → …`, 'coursier');
  await tenir(3800);
  await s.legende(`… → ${ordre.slice(3).join(' → ')}`, 'coursier');
  await tenir(3400);

  // 4. Back-office : le lot et son trajet
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['coursier', 'responsable'], actif: 'responsable' });
    await pageResponsable(s, '/dispatch', 'Relancer le dispatch');
    await s.attendre(() => s.evalDans('responsable', `[...document.querySelectorAll('h2')].some((h) => h.textContent.trim() === 'Lots et tournées')`), 'section des lots', 20000);
    await tenir(1500);
  });
  // Défilement doux jusqu'au lot (le mouvement garde le plan au montage)
  await s.legende(`Back-office : lot de 3 commandes de 3 restaurants accepté par Karim, ${lot.distanceKm.toLocaleString('fr-FR')} km estimés`, 'responsable');
  await s.evalDans('responsable', `[...document.querySelectorAll('h2')].find((h) => h.textContent.trim() === 'Lots et tournées').scrollIntoView({ block: 'start', behavior: 'smooth' })`);
  await tenir(5200);

  // 5. La tournée, arrêt par arrêt, dans l'ordre optimal
  const total = lot.etapes.length;
  let precedent = 'sa position';
  for (const [i, e] of lot.etapes.entries()) {
    const collecte = e.type === 'COLLECTE';
    const lieu = nom(e);
    const autre = collecte ? acteurDuResto[lieu] : acteurDuPrenom[lieu];
    await s.enCoulisse(async () => {
      await scene(s, { acteurs: [autre, 'coursier'], actif: 'coursier' });
      await masquerBandeau(s, autre);
      await cliquerSiPresent(s, 'coursier', 'Retour aux missions', { exact: true }); await tenir(900);
    });
    await s.clic('coursier', `css:[aria-label^="Mission ${e.codeSuivi}"]`);
    await s.enCoulisse(() => s.attendreTexte('coursier', collecte ? 'Récupérer la commande' : 'Scanner le QR du client', 15000));
    await tenir(500);
    await cliquerSiPresent(s, 'coursier', 'Voir tout le trajet', { exact: true });
    await tenir(900);
    if (i === 0) {
      await s.legende(`Carte de la tournée : chaque arrêt est numéroté dans l’ordre de passage, le n° 1 est ${lieu}`, 'coursier');
      await tenir(4000);
    } else if (!collecte && lot.etapes.findIndex((x) => x.type === 'LIVRAISON') === i) {
      await s.legende(`Colis à bord : les adresses des clientes apparaissent sur la carte, ${lieu} est l’arrêt n° ${i + 1}`, 'coursier');
      await tenir(3600);
    }
    const bouton = collecte ? 'Simuler le trajet vers le commerce' : 'Simuler le trajet vers le client';
    await s.legende(`Arrêt ${i + 1}/${total} · ${collecte ? 'collecte' : 'livraison'} : Karim part de ${precedent} vers ${lieu}`, 'coursier');
    await cliquerSiPresent(s, 'coursier', bouton, { exact: true });
    await tenir(3000);
    if (!collecte) {
      await s.enCoulisse(async () => {
        if (!(await s.position(autre, 'Afficher mon QR de remise', { exact: true }))) {
          await naviguer(s, autre, '/'); await tenir(1200);
          await s.clic(autre, 'Suivre', { exact: true }); await tenir(1800);
        }
        await s.eval(`studio.actif(${JSON.stringify(autre)})`);
      });
      await s.legende(`${lieu} suit Karim en direct`, autre);
      await tenir(2400);
    }
    await attendreArrivee(s, bouton);
    if (collecte) {
      const code = await s.enCoulisse(() => codeCollecteChez(RESTOS.find((r) => r.nom === lieu).email, e.commandeId));
      await s.legende(`Arrivé chez ${lieu} : Karim saisit le code imprimé sur l’étiquette`, 'coursier');
      await s.clic('coursier', 'Saisir le code imprimé manuellement', { exact: true }); await tenir(400);
      await s.saisir('coursier', 'Code imprimé sous le QR', code, { lent: i === 0 ? 100 : 45 }); await tenir(400);
      await s.glisser('coursier', 'Glisser : colis récupéré', 340);
      await s.enCoulisse(() => s.attendreTexte('coursier', 'Scanner le QR du client', 15000));
      await tenir(600);
      await s.legende(`Colis de ${lieu} à bord : code vérifié par le serveur`, 'coursier');
      await tenir(1800);
    } else {
      await s.legende(`Karim est arrivé chez ${lieu} (0 m) : la remise peut commencer`, 'coursier');
      await tenir(2400);
      await s.legende(`${lieu} affiche son QR de remise`, autre);
      const qrCapte = capterQrAffiche(s);
      await s.clic(autre, 'Afficher mon QR de remise', { exact: true });
      await s.enCoulisse(() => qrCapte());
      await tenir(1900);
      await s.legende(`Karim scanne le QR de ${lieu} et encaisse le montant exact`, 'coursier');
      await s.clic('coursier', 'Scanner le QR du client', {});
      await s.enCoulisse(async () => { await tenir(1200); await cliquerSiPresent(s, 'coursier', 'Autoriser la caméra', { exact: true }); });
      await s.enCoulisse(() => s.attendreTexte('coursier', 'Livraison confirmée', 25000));
      await tenir(500);
      await s.legende(`Livrée chez ${lieu}${i < total - 1 ? ' · arrêt suivant : n° ' + (i + 2) : ' · tournée terminée'}`, 'coursier');
      await tenir(2200);
    }
    precedent = collecte ? lieu : 'chez ' + lieu;
  }

  // 6. Bilan back-office
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['responsable'], actif: 'responsable' });
    await pageResponsable(s, '/commandes', 'Commandes');
    await tenir(1500);
  });
  await s.legende('3 commandes de 3 restaurants livrées par un seul coursier, dans l’ordre optimal', 'responsable');
  await s.evalDans('responsable', 'window.scrollBy({ top: 240, behavior: "smooth" })');
  await tenir(4200);
  return s.arreter();
};
