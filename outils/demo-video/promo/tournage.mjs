// Tournage du parcours réel, filmé en direct sur plusieurs appareils à la fois.
// Usage : node tournage.mjs <scene> (commande | preparation | offre | collecte | livraison | apres | web)
import { role, pause } from './cdp.mjs';
import { readFileSync } from 'node:fs';

const scene = process.argv[2];
const journalBackend = new URL('../../../.tmp/demo-backend.log', import.meta.url);
const R = {};
for (const n of ['web', 'client', 'partenaire', 'coursier']) R[n] = await role(n);
const { web, client, partenaire, coursier } = R;
for (const n of ['client', 'partenaire', 'coursier']) await R[n].sansBandeau();
const naviguer = async (p, chemin) => { await p.eval(`history.pushState({}, '', ${JSON.stringify(chemin)}); dispatchEvent(new PopStateEvent('popstate', { state: {} }))`); await pause(1800); };
const pageWeb = async (chemin, attendu) => { await web.aller('http://localhost:5173' + chemin, 1500); await web.attendreTexte(attendu, 30000); await web.sansBandeau(); await pause(2500); };
/** Curseur web : glissement réel de la souris (journalisé pour le dessin du curseur). */
async function vers(x, y, duree = 700) {
  const d = web.__curseur || { x: 900, y: 500 }; const n = Math.max(8, Math.round(duree / 22));
  for (let i = 1; i <= n; i++) { const k = i / n, e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; await web.survol(d.x + (x - d.x) * e, d.y + (y - d.y) * e); await pause(duree / n); }
  web.__curseur = { x, y };
}
async function cliquerWeb(texte, o = {}) { const p = await web.position(texte, o); if (!p) throw new Error('web introuvable : ' + texte); await vers(p.x, p.y); await pause(180); await web.clicXY(p.x, p.y); web.__curseur = { x: p.x, y: p.y }; return p; }
const ecran = async (p) => (await p.texte()).replace(/\s+/g, ' ');

try {
  if (scene === 'commande') {
    // Client : accueil → commerce → panier → commande. Le commerce filme la réception en même temps.
    await client.attendreVisible('Chez Amira, Restaurant', {}, 15000).catch(() => {});
    await client.enregistrer('client-commande'); await partenaire.enregistrer('partenaire-reception');
    await pause(1500);
    await client.molette(195, 600, 520, 26, 28); await pause(1300);
    await client.molette(195, 600, -520, 20, 24); await pause(600);
    await client.voir('Chez Amira, Restaurant', true);
    await pause(400);
    await client.clic('Chez Amira, Restaurant'); await pause(2200);
    await client.clic('Ajouter Couscous poulet', { exact: true }); await pause(1000);
    await client.clic('Ajouter Citronnade', { exact: true }); await pause(1200);
    await client.clic('Voir le panier'); await pause(2200);
    await client.voir('Livraison privée', true); await pause(900);
    await client.clic('Livraison de quartier', { exact: true }); await pause(2000);
    await client.clic('Livraison privée', { exact: true }); await pause(1400);
    await client.clic('css:[aria-label^="Commander, total"]');
    await partenaire.attendreTexte('Nouvelle commande', 25000);
    await pause(3500);
    await client.arreter(); await partenaire.arreter();
  }

  if (scene === 'preparation') {
    await client.enregistrer('client-statut'); await partenaire.enregistrer('partenaire-preparation');
    await pause(1200);
    await partenaire.clic('10 min', { exact: true }); await pause(900);
    await partenaire.clic('Accepter · 10 min'); await pause(2500);
    await partenaire.attendreVisible('En cuisine, 1', { exact: true }, 15000);
    await partenaire.clic('En cuisine, 1', { exact: true }); await pause(1500);
    for (let i = 0; i < 4 && !(await partenaire.position('css:[aria-label$=", Acceptée"]')); i++) { await pause(1500); await partenaire.clic('En cuisine, 1', { exact: true }).catch(() => {}); }
    await partenaire.clic('css:[aria-label$=", Acceptée"]'); await partenaire.attendreTexte('Commencer la préparation', 15000); await pause(1000);
    await partenaire.clic('Commencer la préparation', { exact: true });
    await partenaire.attendreVisible('Commande prête', { exact: true }, 15000); await pause(1400);
    await partenaire.clic('Commande prête', { exact: true }); await pause(900);
    await partenaire.glisser('Glisser : commande prête', 360);
    await partenaire.attendreTexte('CODE DE REMISE AU LIVREUR', 15000); await pause(3000);
    await client.arreter(); await partenaire.arreter();
  }

  if (scene === 'offre') {
    await pageWeb('/dispatch', 'Dispatch');
    await coursier.enregistrer('coursier-offre'); await web.enregistrer('web-dispatch');
    await pause(1500);
    await coursier.clic('Simuler une position de départ', { exact: true }); await pause(1000);
    await coursier.clic('Tunis centre', { exact: true });
    await coursier.attendreTexte('Accepter la course', 40000); await pause(3200);
    await coursier.clic('Accepter la course', { exact: true });
    await coursier.attendreTexte('Collecte commerce', 15000); await pause(1500);
    await web.aller('http://localhost:5173/dispatch', 4000); await web.sansBandeau(); await pause(2500);
    await coursier.arreter(); await web.arreter();
  }

  if (scene === 'collecte') {
    const code = (await partenaire.texte()).match(/CODE DE REMISE AU LIVREUR\s+([A-Z0-9]{6})/)?.[1];
    if (!code) throw new Error('code de collecte introuvable');
    await coursier.enregistrer('coursier-collecte'); await partenaire.enregistrer('partenaire-collecte');
    await pause(1200);
    await coursier.clic('css:[aria-label^="Mission FP-"]'); await coursier.attendreTexte('Récupérer la commande', 15000); await pause(1800);
    await coursier.clic('Saisir le code imprimé manuellement', { exact: true }); await pause(800);
    await coursier.saisir('input', code, { lent: 150 }); await pause(900);
    await coursier.glisser('Glisser : colis récupéré', 340);
    await partenaire.attendreTexte('Récupérée par', 15000); await pause(2500);
    await coursier.arreter(); await partenaire.arreter();
  }

  if (scene === 'livraison') {
    const commande = (await ecran(client)).match(/FP-[A-Z0-9]{8}-[A-Z0-9]{3}/)?.[0] || (await ecran(coursier)).match(/FP-[A-Z0-9]{8}-[A-Z0-9]{3}/)?.[0];
    if (!(await coursier.texte()).includes('Étape 2/2')) {
      await coursier.clic('css:[aria-label^="Mission FP-"]'); await coursier.attendreTexte('Simuler le trajet vers le client', 15000);
    }
    await pageWeb('/suivi-live', 'Suivi en direct');
    await client.enregistrer('client-suivi'); await coursier.enregistrer('coursier-trajet'); await web.enregistrer('web-suivi');
    await pause(1200);
    await client.clic('Suivre', { exact: true, delai: 1500 }).catch(() => {}); await pause(2500);
    await coursier.clic('Simuler le trajet vers le client', { exact: true, delai: 2500 }).catch(() => console.log('trajet déjà simulé'));
    await pause(16000);
    await client.clic('Afficher mon QR de remise', { exact: true }); await pause(2800);
    const lignes = readFileSync(journalBackend, 'latin1').split(/\r?\n/).filter((l) => l.includes('code de remise') && (!commande || l.includes(commande)));
    const code = lignes.at(-1)?.match(/est (\d{6})/)?.[1];
    if (!code) throw new Error('code SMS introuvable');
    await coursier.clic('Valider avec le code SMS du client', { exact: true }); await pause(800);
    await coursier.saisir('input', code, { lent: 140 }); await pause(900);
    await coursier.glisser('Glisser : commande livrée', 300);
    await coursier.attendreTexte('ivrée', 15000);
    await client.attendreTexte('ivrée', 15000).catch(() => {}); await pause(3500);
    await client.arreter(); await coursier.arreter(); await web.arreter();
  }

  if (scene === 'web') {
    // Plans du back-office, un clip par page, curseur réel.
    const plans = (process.argv[3] || 'accueil,commandes,bi-finance,previsions,bi-operations,quartier,zones').split(',');
    for (const nom of plans) {
      const attendu = { accueil: 'Tour de contrôle', commandes: 'Commandes', 'bi-finance': 'BI Finance', previsions: 'Prévisions', 'bi-operations': 'BI Opérations', quartier: 'Livraison de quartier', zones: 'Zones et frais' }[nom];
      await pageWeb('/' + nom, attendu);
      await pause(1500);
      web.__curseur = { x: 1100, y: 640 };
      await web.enregistrer('web-' + nom);
      await pause(800);
      if (nom === 'accueil') { await vers(760, 420, 1200); await pause(500); await web.molette(760, 520, 700, 30, 30); await pause(1500); await web.molette(760, 520, -700, 24, 26); await pause(800); }
      if (nom === 'commandes') { await pause(600); await cliquerWeb('Le Bon Couscous'); await pause(2600); await vers(1180, 650, 900); await pause(1600); }
      if (nom === 'bi-finance') { await vers(800, 600, 1000); await web.molette(800, 600, 520, 26, 30); await pause(1500); await cliquerWeb('Semaine', { exact: true }).catch(() => {}); await pause(2500); }
      if (nom === 'previsions') { await vers(700, 560, 1000); await pause(700); await web.molette(700, 560, 260, 16, 30); await pause(2500); }
      if (nom === 'bi-operations') { await web.molette(800, 600, 560, 24, 30); await pause(1200); await cliquerWeb('Vue 3D', { exact: true }).catch(() => {}); await pause(3500); }
      if (nom === 'quartier' || nom === 'zones') { await vers(820, 560, 1100); await cliquerWeb('Vue 3D', { exact: true }).catch(() => {}); await pause(3500); }
      await pause(800);
      await web.arreter();
    }
  }

  if (scene === 'apres') {
    // Après la livraison : caisse du coursier, ventes du commerce.
    await coursier.enregistrer('coursier-caisse'); await partenaire.enregistrer('partenaire-ventes');
    await pause(1000);
    await coursier.clic('Caisse', { exact: true }); await partenaire.clic('Ventes', { exact: true });
    await pause(4500);
    await partenaire.molette(195, 600, 500, 24, 30); await coursier.molette(195, 600, 400, 24, 30);
    await pause(2500);
    await coursier.arreter(); await partenaire.arreter();
  }
} catch (e) {
  console.error('ERREUR', e.message);
  for (const n of Object.keys(R)) { try { await R[n].arreter(); } catch {} }
  for (const n of ['client', 'partenaire', 'coursier']) console.error(n, ':', (await ecran(R[n])).slice(0, 300));
}
for (const n of Object.keys(R)) R[n].detacher();
process.exit(0);
