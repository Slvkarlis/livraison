// Étape 4 · Dispatch : Karim démarre son service, le lot lui est proposé, il accepte.
import { carton, masquerBandeau, pageResponsable, tenir } from './commun.mjs';
export default async (s) => {
  await s.scene({ num: 'Étape 4 · Dispatch', titre: 'Le bon coursier reçoit l’offre', acteurs: ['coursier', 'responsable'], actif: 'coursier' });
  await s.legende('Karim démarre son service à Tunis centre', 'coursier');
  await masquerBandeau(s, 'coursier');
  await pageResponsable(s, '/dispatch', 'Dispatch');
  await s.demarrer('04-dispatch');
  await carton(s, { numero: 'Étape 4 · Dispatch', titre: 'Le bon coursier reçoit l’offre', sousTitre: 'Lot formé automatiquement, offre limitée dans le temps',
    etapes: [{ acteur: 'coursier', texte: 'Karim démarre son service dans sa zone' }, { acteur: 'coursier', texte: 'Le dispatch lui propose la course, compte à rebours' }, { acteur: 'responsable', texte: 'Le responsable voit le lot partir' }] });
  await s.clic('coursier', 'Simuler une position de départ', { exact: true }); await tenir(1000);
  await s.clic('coursier', 'Tunis centre', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Accepter la course', 30000));
  await s.legende('Nouvelle course : 22 DT à encaisser, trajet estimé', 'coursier');
  await tenir(2600);
  await s.clic('coursier', 'Accepter la course', { exact: true });
  await s.enCoulisse(() => s.attendreTexte('coursier', 'Collecte commerce', 15000));
  await tenir(800);
  await s.legende('Course acceptée : le back-office suit le dispatch en direct', 'responsable');
  await s.enCoulisse(async () => { await s.charger('responsable', '/dispatch'); await s.attendreTexte('responsable', 'Dispatch', 20000); await tenir(1500); await masquerBandeau(s, 'responsable'); });
  await tenir(2800);
  return s.arreter();
};
