/**
 * Pastille ⓘ : définition d'un indicateur au survol ou au focus clavier (lue aussi par les lecteurs d'écran).
 * Une phrase : ce que mesure le chiffre, sur quelle période, et d'où il vient.
 */
export function Info({ texte }: { texte: string }) {
  return (
    <span className="info" tabIndex={0} role="img" aria-label={`Définition : ${texte}`} data-info={texte}>
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 7v4.2M8 4.6v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}
