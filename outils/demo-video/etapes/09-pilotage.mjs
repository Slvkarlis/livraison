// Étape 9 · Pilotage : BI Finance puis prévisions IA (back-office seul, pleine largeur).
import { carton, naviguer, pageResponsable, tenir } from './commun.mjs';

const descendre = (s, y) => s.evalDans('responsable', `window.scrollTo({ top: ${y}, behavior: 'smooth' })`);

export default async (s) => {
  await s.scene({ num: 'Étape 9 · Pilotage', titre: 'Piloter avec la BI et l’IA', acteurs: ['responsable'], actif: 'responsable' });
  await s.legende('BI Finance : volume d’affaires, revenus et panier moyen (données simulées)', 'responsable');
  await pageResponsable(s, '/bi-finance', 'BI');
  await s.evalDans('responsable', 'window.scrollTo(0, 0)');
  await tenir(2500);

  await s.demarrer('09-pilotage');
  await carton(s, { numero: 'Étape 9 · Pilotage', titre: 'Piloter avec la BI et l’IA', sousTitre: 'Indicateurs financiers et prévisions de demande',
    etapes: [{ acteur: 'responsable', texte: 'BI Finance : rentabilité et trésorerie' }, { acteur: 'responsable', texte: 'Prévisions IA : demande par zone, renforts conseillés' }] });

  await tenir(2600);
  await descendre(s, 480);
  await tenir(3200);

  await s.legende('Prévisions IA : demande par zone et par heure, renforts conseillés', 'responsable');
  await s.evalDans('responsable', `document.documentElement.style.scrollBehavior='auto'; window.scrollTo({ top: 0, behavior: 'instant' })`);
  await s.eval(`studio.url('localhost:5173/previsions')`);
  await naviguer(s, 'responsable', '/previsions');
  await tenir(2600);
  await descendre(s, 420);
  await tenir(3800);
  return s.arreter();
};
