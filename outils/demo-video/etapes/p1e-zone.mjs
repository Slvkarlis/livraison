// Parcours · Étape 1 (e) : le responsable rattache Youssef à sa zone et lui affecte un véhicule.
import { appel, connexion } from '../pilote.mjs';
import { castParcours, choisirOption, marquerBouton, pageResponsable, repetition, scene, tenir } from './commun.mjs';

export default async (s, o, [mode]) => {
  repetition(s, mode === 'repetition');
  const { youssef } = castParcours();
  const nomComplet = `${youssef.prenom} ${youssef.nom}`;
  await scene(s, { num: 'Étape 1 · Mise en service', titre: 'Zone et véhicule du coursier', acteurs: ['responsable'], actif: 'responsable', fondu: false });
  await s.legende('Livreurs : Youssef est rattaché à la zone de Tunis Centre', 'responsable');
  // Véhicule déclaré par Youssef, ajouté au parc (tous les véhicules existants sont déjà affectés).
  const immat = mode === 'repetition' ? '9' + String(Date.now()).slice(-2) + ' TU ' + String(Date.now()).slice(-4) : '214 TU 7781';
  const jeton = await connexion('admin@fleetpulse.tn');
  await appel(jeton, 'POST', '/api/admin/vehicules', { immatriculation: immat, type: 'Scooter 125', capaciteKg: 20, consommationLitres100Km: 3 }).catch((e) => { if (!/409/.test(e.message)) throw e; });
  await pageResponsable(s, '/livreurs', 'Livreurs');
  await s.attendreTexte('responsable', youssef.email, 20000).catch(() => {});

  await s.demarrer('p1e-zone');
  await tenir(1600);
  await s.saisir('responsable', 'Nom, email', youssef.prenom + ' ' + youssef.nom.slice(0, 4), { lent: 60 });
  await tenir(1200);
  if (!(await marquerBouton(s, 'responsable', youssef.email, 'zone-youssef')) && !(await marquerBouton(s, 'responsable', nomComplet, 'zone-youssef')))
    throw new Error('ligne Youssef introuvable');
  await s.evalDans('responsable', `(() => { const b = document.querySelector('[aria-label="zone-youssef"]'); const tr = b.closest('tr');
    const z = [...tr.querySelectorAll('button')].find((x) => /^(Zones|Assigner une zone)$/.test(x.textContent.trim())); if (z) { b.removeAttribute('aria-label'); z.setAttribute('aria-label', 'zone-youssef'); } })()`);
  await s.clic('responsable', 'zone-youssef', { exact: true }); await tenir(1800);
  await s.legende('Il ajoute une zone secondaire, Ennasr, pour les renforts', 'responsable');
  await s.clic('responsable', 'css:.modale select'); await choisirOption(s, 'responsable', '.modale select', 'Ennasr'); await tenir(700);
  await choisirOption(s, 'responsable', '.modale select', 'Secondaire', 1); await tenir(700);
  await s.clic('responsable', 'Ajouter la zone', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => /Ennasr[\s\S]*Secondaire|Secondaire[\s\S]*Ennasr/i.test(await s.texte('responsable')), 'zone ajoutée', 15000));
  await s.legende('Zones enregistrées : chaque modification est inscrite au journal d’audit', 'responsable');
  await tenir(2400);
  await s.clic('responsable', 'css:.modale button[aria-label="Fermer"], .modale .fermer').catch(() => s.clic('responsable', 'Fermer', { exact: true }));
  await tenir(900);
  await s.legende('Puis il lui affecte un scooter de la flotte', 'responsable');
  const sel = `select[aria-label="Véhicule de ${nomComplet}"]`;
  await s.clic('responsable', 'css:' + sel);
  const ok = await s.evalDans('responsable', `(() => { const sel = document.querySelector(${JSON.stringify(sel)}); if (!sel) return null;
    const o = [...sel.options].find((x) => x.value && x.textContent.includes(${JSON.stringify(immat)})); if (!o) return null;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, o.value);
    sel.dispatchEvent(new Event('change', { bubbles: true })); return o.textContent; })()`);
  await tenir(3000);
  return { ...(await s.arreter()), vehicule: ok };
};
