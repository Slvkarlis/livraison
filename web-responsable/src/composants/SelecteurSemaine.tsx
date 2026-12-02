import { decalerJour, formatJourLong, lundiDe } from '../format';

/**
 * Choix d'une semaine (lundi → dimanche) par flèches ← →, avec un saut direct par date.
 * max : dernier lundi autorisé (ex. semaine dernière pour un closing, une semaine en cours n'étant pas close).
 */
export function SelecteurSemaine({ lundi, onChange, max, desactive }: {
  lundi: string; onChange: (lundi: string) => void; max?: string; desactive?: boolean;
}) {
  const dimanche = decalerJour(lundi, 6);
  const suivantInterdit = !!max && decalerJour(lundi, 7) > max;
  return (
    <div className="selecteur-semaine" role="group" aria-label="Semaine">
      <button type="button" className="bouton secondaire fleche" aria-label="Semaine précédente" disabled={desactive}
        onClick={() => onChange(decalerJour(lundi, -7))}>←</button>
      <span className="selecteur-semaine-libelle" aria-live="polite">
        Semaine du <strong>{formatJourLong(lundi)}</strong> au <strong>{formatJourLong(dimanche)}</strong>
      </span>
      <button type="button" className="bouton secondaire fleche" aria-label="Semaine suivante" disabled={desactive || suivantInterdit}
        onClick={() => onChange(decalerJour(lundi, 7))}>→</button>
      <label className="selecteur-semaine-saut">
        <span className="sr-only">Aller à la semaine d’un jour donné</span>
        <input type="date" value={lundi} max={max ? decalerJour(max, 6) : undefined} disabled={desactive}
          onChange={(e) => { if (e.target.value) { const l = lundiDe(e.target.value); onChange(max && l > max ? max : l); } }} />
      </label>
    </div>
  );
}
