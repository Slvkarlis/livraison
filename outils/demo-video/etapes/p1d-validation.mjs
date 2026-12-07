// Parcours · Étape 1 (d) : le responsable valide la pâtisserie puis le coursier ; chacun voit son espace s'ouvrir.
import { castParcours, marquerBouton, masquerBandeau, pageResponsable, repetition, scene, tenir } from './commun.mjs';

const TITRE = { num: 'Étape 1 · Validation', titre: 'Le responsable valide les candidatures' };

async function valider(s, email, etiquette) {
  await s.enCoulisse(async () => {
    await s.clic('responsable', 'Actualiser', { exact: true }); await s.attendreTexte('responsable', email, 15000);
    if (!(await marquerBouton(s, 'responsable', email, etiquette))) throw new Error('ligne introuvable : ' + email);
  });
  await tenir(600);
  await s.clic('responsable', etiquette, { exact: true }); await tenir(1700);
  await s.clic('responsable', 'Valider le dossier', { exact: true }); await tenir(900);
  await s.clic('responsable', 'Confirmer', { exact: true });
  await s.enCoulisse(() => s.attendre(async () => !(await s.texte('responsable')).includes('Valider le dossier'), 'dossier validé', 15000));
  await tenir(1300);
}
async function actualiser(s, acteur, attendu) {
  await s.clic(acteur, 'Actualiser le statut', { exact: true });
  await s.enCoulisse(async () => {
    for (let i = 0; i < 4; i++) {
      try { await s.attendre(async () => !(await s.texte(acteur)).includes('Suivi de mon dossier'), attendu, 7000); return; }
      catch { await s.clic(acteur, 'Actualiser le statut', { exact: true }).catch(() => {}); }
    }
    throw new Error('espace non ouvert : ' + acteur);
  });
  await masquerBandeau(s, acteur);
}

export default async (s, o, [mode]) => {
  repetition(s, mode === 'repetition');
  const { sana, youssef } = castParcours();
  await scene(s, { ...TITRE, acteurs: ['responsable'], actif: 'responsable', fondu: false });
  await s.legende('Dossiers candidats : un commerce et un coursier attendent', 'responsable');
  await pageResponsable(s, '/dossiers', 'Dossiers de candidature');
  await s.enCoulisse(async () => { await s.clic('responsable', 'Actualiser', { exact: true }); await s.attendreTexte('responsable', youssef.email, 15000); });

  await s.demarrer('p1d-validation');
  await tenir(2800);
  await s.legende('Il vérifie le dossier de la pâtisserie et le valide', 'responsable');
  await valider(s, sana.email, 'dossier-sana');

  await scene(s, { ...TITRE, acteurs: ['partenaire'], actif: 'partenaire' });
  await s.legende('Côté commerce, Sana actualise : son compte partenaire est actif', 'partenaire');
  await tenir(900);
  await actualiser(s, 'partenaire', 'espace partenaire');
  await tenir(2600);

  await scene(s, { ...TITRE, acteurs: ['responsable'], actif: 'responsable' });
  await s.legende('Puis il valide le dossier du coursier', 'responsable');
  await valider(s, youssef.email, 'dossier-youssef');

  await scene(s, { ...TITRE, acteurs: ['coursier'], actif: 'coursier' });
  await s.legende('Youssef actualise : son espace coursier est ouvert', 'coursier');
  await tenir(900);
  await actualiser(s, 'coursier', 'espace coursier');
  await tenir(2800);
  return { ...(await s.arreter()), partenaire: (await s.texte('partenaire')).slice(0, 120), coursier: (await s.texte('coursier')).slice(0, 120) };
};
