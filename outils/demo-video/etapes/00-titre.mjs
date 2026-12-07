// Carton titre de la vidéo complète (enregistré depuis le studio).
import { tenir } from './commun.mjs';
export default async (s) => {
  await s.demarrer('00-titre');
  await s.eval(`studio.carton(${JSON.stringify({ numero: 'Démonstration · 9 étapes', titre: 'FleetPulse — parcours complet',
    sousTitre: 'Une commande suivie de bout en bout · données simulées', pas: 380,
    etapes: [{ acteur: 'client', texte: 'Hana commande depuis l’app client' }, { acteur: 'partenaire', texte: 'Chez Amira prépare la commande' },
      { acteur: 'coursier', texte: 'Karim collecte, livre et encaisse' }, { acteur: 'responsable', texte: 'Le responsable valide, arbitre et pilote' }] })})`);
  await tenir(4800);
  return s.arreter();
};
