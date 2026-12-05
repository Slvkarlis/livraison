import { useId } from 'react';
import type { DecouverteVue, EtatDecouverte } from '../api';

/** Icône « IA » : trois étincelles sur un carré violet ; en mode « recherche », un balayage radar tourne derrière. */
export function IconeIa({ taille = 44, recherche = false }: { taille?: number; recherche?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <span className={'ia-icone' + (recherche ? ' ia-cherche' : '')} style={{ width: taille, height: taille }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width={taille} height={taille}>
        <defs>
          <linearGradient id={'g' + id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#A78BFA" /><stop offset=".55" stopColor="#7C3AED" /><stop offset="1" stopColor="#C026D3" />
          </linearGradient>
          <radialGradient id={'l' + id} cx=".3" cy=".25" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".45" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        </defs>
        <rect x="1" y="1" width="46" height="46" rx="14" fill={`url(#g${id})`} />
        <rect x="1" y="1" width="46" height="46" rx="14" fill={`url(#l${id})`} />
        <g fill="#fff">
          <path className="ia-etincelle e1" d="M21 10c1.2 6.3 4.7 9.8 11 11-6.3 1.2-9.8 4.7-11 11-1.2-6.3-4.7-9.8-11-11 6.3-1.2 9.8-4.7 11-11z" />
          <path className="ia-etincelle e2" d="M35 26c.6 3.2 2.4 5 5.6 5.6-3.2.6-5 2.4-5.6 5.6-.6-3.2-2.4-5-5.6-5.6 3.2-.6 5-2.4 5.6-5.6z" />
          <path className="ia-etincelle e3" d="M34.5 7.5c.4 2 1.5 3.1 3.5 3.5-2 .4-3.1 1.5-3.5 3.5-.4-2-1.5-3.1-3.5-3.5 2-.4 3.1-1.5 3.5-3.5z" />
        </g>
      </svg>
    </span>
  );
}

const FMT_DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const FMT_COURT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const FMT_HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function ilYa(iso: string, maintenant = Date.now()) {
  const min = Math.max(0, Math.round((maintenant - Date.parse(iso)) / 60000));
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return `il y a ${j} jour${j > 1 ? 's' : ''}`;
}

const modele = (m: string | null) => m == null ? null : m.startsWith('ia:') ? `modèle d’IA (${m.slice(3)})` : 'règle de repli (service d’IA indisponible)';

function Historique({ liste }: { liste: DecouverteVue[] }) {
  const runs = [...liste].reverse();
  const max = Math.max(1, ...runs.map(d => d.nouveaux));
  // Plusieurs exécutions le même jour : l'heure les distingue mieux que la date
  const jours = runs.map(d => FMT_COURT.format(new Date(d.debut)).replace('.', ''));
  const libelle = (i: number) => jours.filter(j => j === jours[i]).length > 1 ? FMT_HEURE.format(new Date(runs[i].debut)) : jours[i];
  return (
    <div className="ia-histo" aria-label="Nouveaux commerces des dernières découvertes">
      {runs.map((d, i) => (
        <span key={d.id} className={'ia-histo-barre' + (d.statut === 'ECHEC' ? ' echec' : '') + (d.statut === 'EN_COURS' ? ' cours' : '')}
          title={`${FMT_COURT.format(new Date(d.debut))} : ${d.statut === 'ECHEC' ? 'échec' : `${d.nouveaux} nouveau${d.nouveaux > 1 ? 'x' : ''}`}`}>
          <i style={{ height: d.statut === 'ECHEC' ? '100%' : `${Math.max(8, 100 * d.nouveaux / max)}%` }} />
          <small>{libelle(i)}</small>
        </span>
      ))}
    </div>
  );
}

/** Carte « Dernière découverte » : ce que l'IA a trouvé, quand, et la suite planifiée. */
export function CarteDecouverte({ etat, lancement, onLancer }: { etat: EtatDecouverte | null; lancement: boolean; onLancer: () => void }) {
  const d = etat?.derniere ?? null;
  const enCours = !!etat?.enCours || d?.statut === 'EN_COURS';
  const progression = d && d.zonesTotal ? Math.round(100 * d.zonesAnalysees / d.zonesTotal) : 0;
  return (
    <section className={'ia-carte' + (enCours ? ' en-cours' : '')} aria-live="polite">
      <div className="ia-halo" aria-hidden="true" />
      <div className="ia-tete">
        <IconeIa taille={52} recherche={enCours} />
        <div>
          <p className="ia-surtitre"><span className="ia-pastille">IA</span> Découverte automatique de commerces</p>
          <h2>{enCours ? 'Exploration en cours…' : d ? 'Dernière découverte' : 'Aucune découverte pour l’instant'}</h2>
          {d && !enCours && <p className="ia-quand"><b>{ilYa(d.fin ?? d.debut)}</b> · {FMT_DATE.format(new Date(d.fin ?? d.debut))} · {d.declencheur === 'AUTOMATIQUE' ? 'lancée automatiquement' : 'lancée à la main'}</p>}
          {enCours && <p className="ia-quand">{d?.zoneCourante ? <>Lecture d’OpenStreetMap : <b>{d.zoneCourante}</b></> : 'Préparation…'}{d ? ` · zone ${Math.min(d.zonesAnalysees + 1, d.zonesTotal)} sur ${d.zonesTotal}` : ''}</p>}
          {!d && !enCours && <p className="ia-quand">L’IA explore chaque zone sur OpenStreetMap, ajoute les commerces inconnus et les classe par potentiel.</p>}
        </div>
      </div>

      {enCours && <div className="ia-progression" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progression}><span style={{ width: `${Math.max(6, progression)}%` }} /></div>}

      {d && (
        <div className="ia-corps">
          <div className="ia-chiffre">
            <span className="ia-plus">+{d.nouveaux}</span>
            <span>nouveau{d.nouveaux > 1 ? 'x' : ''} commerce{d.nouveaux > 1 ? 's' : ''}{enCours ? ' jusqu’ici' : ''}</span>
          </div>
          <ul className="ia-stats">
            <li><b>{d.commercesTrouves}</b> analysés</li>
            <li><b>{d.zonesAnalysees}/{d.zonesTotal}</b> zones</li>
            <li><b>{d.doublons}</b> déjà connus</li>
            <li><b>{d.dejaPartenaires}</b> déjà partenaires</li>
            <li><b>{d.sansNom}</b> sans nom</li>
            {!enCours && d.scoresRecalcules > 0 && <li className="ia-stat-score"><b>{d.scoresRecalcules}</b> notés · {modele(d.modeleScore)}</li>}
          </ul>
          {etat && etat.historique.length > 1 && <Historique liste={etat.historique} />}
        </div>
      )}

      {d?.message && !enCours && <p className={'ia-message' + (d.statut === 'ECHEC' ? ' echec' : '')}>{d.statut === 'ECHEC' ? 'Échec : ' : 'Attention : '}{d.message}</p>}

      <div className="ia-pied">
        <span className="ia-prochaine">
          {etat?.auto && etat.prochaine
            ? <>Prochaine découverte <b>{FMT_DATE.format(new Date(etat.prochaine))}</b> · {etat.frequence}</>
            : 'Planification coupée : lancement manuel uniquement.'}
        </span>
        <button type="button" className="ia-bouton" disabled={enCours || lancement} onClick={onLancer}>
          <IconeIa taille={18} recherche={enCours} />{enCours ? 'Exploration…' : 'Lancer maintenant'}
        </button>
      </div>
      <p className="ia-source">Commerces réels © contributeurs OpenStreetMap (ODbL). Score de potentiel : modèle entraîné sur un historique <b>simulé</b>. Le contact reste humain.</p>
    </section>
  );
}
