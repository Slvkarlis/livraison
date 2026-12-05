// Vidéo 2 · Dispatch par lot : les trois colis du groupe deviennent prêts, le dispatch propose UN lot au coursier,
// Karim accepte, collecte les trois colis puis les remet dans l'ordre optimisé (remise par scan du QR de chaque cliente).
// À lancer juste après q1-quartier.mjs (mêmes connexions, Karim en service).
import { carton, masquerBandeau, naviguer, pageResponsable, tenir } from './commun.mjs';
import { NOMS_FILM, NOMS_REPET } from './q-connexions.mjs';
import { VOISINS_FILM, VOISINS_REPET } from './q-preparer.mjs';
import { codeCollecte, lotKarim } from './q-codes.mjs';
import { capterQrAffiche } from './q-camera.mjs';

const scene = (s, o) => s.eval(`studio.scene(${JSON.stringify({ fondu: true, ...o })})`);
const cliquerSiPresent = async (s, a, t, o = {}) => { if (await s.position(a, t, o)) { await s.clic(a, t, o); return true; } return false; };

/** Le commerce passe une commande « en cuisine » à « prête » (geste de glissement). */
async function preparer(s, prenom) {
  await s.clic('partenaire', 'css:[aria-label^="En cuisine, "]'); await tenir(900);
  if (!(await s.position('partenaire', `css:[aria-label$="de ${prenom}, Acceptée"]`))) return; // déjà prête (reprise)
  await s.clic('partenaire', `css:[aria-label$="de ${prenom}, Acceptée"]`);
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'Commencer la préparation', 15000));
  await tenir(500);
  await s.clic('partenaire', 'Commencer la préparation', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !!(await s.position('partenaire', 'Commande prête', { exact: true })), 'bouton prête', 15000));
  await tenir(400);
  await s.clic('partenaire', 'Commande prête', { exact: true }); await tenir(600);
  await s.glisser('partenaire', 'Glisser : commande prête', 360);
  await s.enCoulisse(() => s.attendreTexte('partenaire', 'CODE DE REMISE AU LIVREUR', 15000));
  await tenir(700);
  await revenir(s);
}
/** Retour à la liste des commandes (le bouton peut ne pas réagir pendant une transition : on réessaie). */
async function revenir(s) {
  for (let i = 0; i < 6; i++) {
    if (await s.position('partenaire', 'css:[aria-label^="En cuisine, "]')) return;
    await naviguer(s, 'partenaire', '/partenaire');
    await tenir(900);
  }
  throw new Error('liste des commandes du partenaire introuvable');
}

export default async (s, o, args = []) => {
  const repet = args[0] === 'repetition';
  const N = repet ? NOMS_REPET : NOMS_FILM, EMAILS = repet ? VOISINS_REPET : VOISINS_FILM;
  const ACTEUR = { [N.client]: 'client', [N.client2]: 'client2', [N.client3]: 'client3' };
  const EMAIL = { client: EMAILS[0], client2: EMAILS[1], client3: EMAILS[2] };

  await s.scene({ num: 'Dispatch par lot', titre: 'Un coursier, trois colis, un seul trajet', acteurs: ['partenaire', 'coursier'], actif: 'partenaire', noms: N });
  for (const a of ['partenaire', 'coursier']) await masquerBandeau(s, a);
  await naviguer(s, 'coursier', '/');
  await s.evalDans('coursier', 'window.scrollTo(0, 0)');
  await s.legende('Les trois commandes du groupe sont en cuisine chez Amira', 'partenaire');
  await s.clic('partenaire', 'Masquer cette alerte, la commande reste dans Commandes', { exact: true, delai: 1500 }).catch(() => {});

  await s.demarrer('q2-lot');
  await carton(s, { numero: 'Dispatch par lot', titre: 'Un coursier, trois colis, un seul trajet', sousTitre: 'Le lot formé par le groupe de quartier est proposé au meilleur coursier de la zone',
    etapes: [{ acteur: 'partenaire', texte: 'Amira déclare les trois colis prêts' },
      { acteur: 'coursier', texte: 'Karim reçoit UNE offre : lot de 3 courses, 60 s pour accepter' },
      { acteur: 'responsable', texte: 'Le back-office suit le lot et sa tournée optimisée' },
      { acteur: 'coursier', texte: 'Une seule collecte au commerce : trois codes vérifiés' },
      { acteur: 'client', texte: 'Carte numérotée : remises dans l’ordre, chacune à l’arrivée, par scan du QR' }] }, 4600);

  // 1. Préparation des trois colis -> offre du lot
  await s.legende('Amira lance la préparation puis glisse « commande prête »', 'partenaire');
  await preparer(s, N.client);
  await s.legende('Deuxième colis du groupe…', 'partenaire');
  await preparer(s, N.client2);
  await s.legende('…et le troisième : tout le groupe est prêt', 'partenaire');
  await preparer(s, N.client3);
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Accepter la course', 30000));
  await s.eval('studio.actif("coursier")');
  await tenir(600);
  await s.legende('Le dispatch propose UN lot à Karim : 3 courses, un trajet, compte à rebours', 'coursier');
  await tenir(3600);
  await s.clic('coursier', 'Accepter la course', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Tournée groupée', 15000));
  await tenir(600);
  await s.evalDans('coursier', `[...document.querySelectorAll('body *')].find((e) => (e.innerText || '').startsWith('Tournée groupée'))?.scrollIntoView({ block: 'start', behavior: 'smooth' })`);
  await s.legende('Lot accepté : 3 collectes puis 3 livraisons, dans l’ordre calculé', 'coursier');
  await tenir(3600);

  // 2. Back-office : le lot dans le dispatch
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['coursier', 'responsable'], actif: 'responsable' });
    await pageResponsable(s, '/dispatch', 'Relancer le dispatch');
    await s.evalDans('responsable', `[...document.querySelectorAll('h2, h3, div')].find((x) => /lots et tournées/i.test(x.textContent || '') && x.children.length < 3)?.scrollIntoView({ block: 'start' })`);
    await tenir(900);
  });
  await s.legende('Back-office : lot « Quartier » accepté par Karim, 3 commandes, trajet estimé', 'responsable');
  await tenir(4200);

  // 3. Collecte des trois colis
  const lot = await s.enCoulisse(() => lotKarim());
  const collectes = lot.etapes.filter((e) => e.type === 'COLLECTE'), livraisons = lot.etapes.filter((e) => e.type !== 'COLLECTE');
  await s.enCoulisse(() => scene(s, { acteurs: ['partenaire', 'coursier'], actif: 'coursier' }));
  for (const [i, e] of collectes.entries()) {
    const code = await s.enCoulisse(() => codeCollecte(e.commandeId));
    if (i > 0) { await s.clic('coursier', 'Retour aux missions', { exact: true }); await tenir(900); }
    await s.clic('coursier', `css:[aria-label^="Mission ${e.codeSuivi}"]`);
    await s.enCoulisse(() => s.attendreTexte('coursier', 'Récupérer la commande', 15000));
    await tenir(600);
    if (i === 0) await s.legende('À la collecte, Karim saisit le code imprimé sur chaque colis', 'coursier');
    else await s.legende(`Colis ${i + 1} sur 3 : code vérifié par le serveur`, 'coursier');
    await s.clic('coursier', 'Saisir le code imprimé manuellement', { exact: true }); await tenir(400);
    await s.saisir('coursier', 'Code imprimé sous le QR', code, { lent: i === 0 ? 110 : 40 }); await tenir(400);
    await s.glisser('coursier', 'Glisser : colis récupéré', 340);
    await s.enCoulisse(() => s.attendreTexte('coursier', 'Scanner le QR du client', 15000));
    await tenir(700);
  }
  await s.eval('studio.actif("partenaire")');
  await s.enCoulisse(async () => { await s.clic('partenaire', 'css:[aria-label^="Prêtes, "]').catch(() => {}); await tenir(800); await s.clic('partenaire', 'css:[aria-label^="Terminées, "]').catch(() => {}); await tenir(1200); });
  await s.legende('Les trois colis sont partis : le commerce les voit récupérés par Karim', 'partenaire');
  await tenir(2800);

  // 4. Trois remises dans l'ordre de la tournée : carte numérotée, trajet depuis l'arrêt précédent, remise à l'arrivée seulement
  const ordre = livraisons.map((e) => e.libelle.split(' — ')[0].trim());
  for (const [i, e] of livraisons.entries()) {
    const prenom = ordre[i], a = ACTEUR[prenom];
    await s.enCoulisse(async () => {
      await scene(s, { acteurs: [a, 'coursier'], actif: 'coursier' });
      await masquerBandeau(s, a);
      await cliquerSiPresent(s, 'coursier', 'Retour aux missions', { exact: true }); await tenir(900);
    });
    await s.clic('coursier', `css:[aria-label^="Mission ${e.codeSuivi}"]`);
    await s.enCoulisse(() => s.attendreTexte('coursier', 'Scanner le QR du client', 15000));
    await tenir(600);
    if (i === 0) {
      await cliquerSiPresent(s, 'coursier', 'Voir tout le trajet', { exact: true });
      await tenir(900);
      await s.legende(`Carte de la tournée : les 3 clientes numérotées dans l’ordre · 1 ${ordre[0]}, 2 ${ordre[1]}, 3 ${ordre[2]}`, 'coursier');
      await tenir(4200);
      await s.legende(`Première remise : ${prenom} (point rouge n° 1), la plus proche du commerce`, 'coursier');
      await tenir(3000);
    } else {
      await cliquerSiPresent(s, 'coursier', 'Voir tout le trajet', { exact: true });
      await tenir(900);
      await s.legende(`${ordre[i - 1]} livrée (✓) : arrêt suivant n° ${i + 1}, ${prenom}`, 'coursier');
      await tenir(3200);
    }
    await s.legende(`Arrêt ${i + 1} sur 3 : Karim part ${i === 0 ? 'du commerce' : 'de chez ' + ordre[i - 1]} vers ${prenom}`, 'coursier');
    await cliquerSiPresent(s, 'coursier', 'Simuler le trajet vers le client', { exact: true });
    await tenir(3200);
    await s.enCoulisse(async () => {
      if (!(await s.position(a, 'Afficher mon QR de remise', { exact: true }))) {
        await naviguer(s, a, '/'); await tenir(1200);
        await s.clic(a, 'Suivre', { exact: true }); await tenir(1800);
      }
      await s.eval(`studio.actif(${JSON.stringify(a)})`);
    });
    await s.legende(`${prenom} suit Karim en direct sur sa carte`, a);
    await tenir(2800);
    // le trajet simulé dure ~100 s : on attend l'arrivée hors champ
    await s.enCoulisse(async () => {
      await tenir(2500);
      await s.attendre(async () => (await s.texte('coursier')).includes('Vous êtes arrivé')
        && !!(await s.position('coursier', 'Simuler le trajet vers le client', { exact: true })), 'arrivée du coursier', 180000);
      await s.eval('studio.actif("coursier")');
      await tenir(800);
    });
    await s.legende(`Karim est arrivé chez ${prenom} (0 m) : la remise peut commencer`, 'coursier');
    await tenir(3000);
    await s.legende(`${prenom} affiche son QR de remise`, a);
    const qrCapte = capterQrAffiche(s);
    await s.clic(a, 'Afficher mon QR de remise', { exact: true });
    await s.enCoulisse(() => qrCapte());
    await tenir(2200);
    await s.legende(`Karim scanne le QR de ${prenom} et encaisse le montant exact`, 'coursier');
    await s.clic('coursier', 'Scanner le QR du client', {});
    await s.enCoulisse(async () => {
      await tenir(1200);
      await cliquerSiPresent(s, 'coursier', 'Autoriser la caméra', { exact: true });
    });
    await s.enCoulisse(() => s.attendreTexte('coursier', 'Livraison confirmée', 25000));
    await tenir(600);
    await s.legende(`Livrée chez ${prenom} : espèces encaissées${i < 2 ? ', cap sur l’arrêt n° ' + (i + 2) : ', tournée terminée'}`, 'coursier');
    await tenir(2400);
  }

  // 5. Bilan dans le back-office
  await s.enCoulisse(async () => {
    await scene(s, { acteurs: ['responsable'], actif: 'responsable' });
    await pageResponsable(s, '/quartier', 'Mutualisation des commandes');
    await s.attendre(() => s.evalDans('responsable', `(() => { const h = [...document.querySelectorAll('h2')].find((x) => x.textContent.includes('Groupes de voisins')); if (h) h.scrollIntoView({ block: 'center' }); return !!h; })()`), 'tableau des groupes', 20000);
    await tenir(800);
  });
  await s.legende('Bilan : 3 commandes, 1 lot, 1 coursier · kilomètres et frais économisés par groupe', 'responsable');
  await tenir(4600);
  return s.arreter();
};
