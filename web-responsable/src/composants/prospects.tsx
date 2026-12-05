import { IconeIa } from './DecouverteIa';

/** Présentation commune des prospects (Prévisions et Prospection) : rang, commerce, score en barre, statut en pastille. */
export const STATUTS_PROSPECT: Record<string, { libelle: string; ton: string }> = {
  A_CONTACTER: { libelle: 'À contacter', ton: 'accent' },
  CONTACTE: { libelle: 'Contacté', ton: 'neutre' },
  INTERESSE: { libelle: 'Intéressé', ton: 'succes' },
  INSCRIT: { libelle: 'Inscrit', ton: 'succes' },
  REFUSE: { libelle: 'Refusé', ton: 'danger' },
};

export const statutProspect = (statut: string) => STATUTS_PROSPECT[statut] ?? { libelle: statut.replace('_', ' '), ton: 'neutre' };

export const categorie = (c: string) => c === 'EPICERIE' ? 'Épicerie' : c.charAt(0) + c.slice(1).toLowerCase().replace('_', ' ');

export function RangProspect({ rang }: { rang: number }) {
  return <span className={'pv-rang' + (rang <= 3 ? ' podium' : '')}>{rang}</span>;
}

/** Trouvé par la découverte automatique (IA + OpenStreetMap) il y a moins de 7 jours. */
export const estNouveau = (p: { decouverteId: number | null; creeLe: string | null }, maintenant = Date.now()) =>
  p.decouverteId != null && p.creeLe != null && maintenant - Date.parse(p.creeLe) < 7 * 86_400_000;

/** onOuvrir : le nom devient un bouton qui ouvre la fiche du commerce. */
export function CommerceProspect({ nom, cat, nouveau = false, onOuvrir }: { nom: string; cat: string; nouveau?: boolean; onOuvrir?: () => void }) {
  return (
    <div className={'pv-commerce' + (nouveau ? ' nouveau' : '')}>
      <span className="pv-initiale">{nom.trim().charAt(0).toUpperCase()}</span>
      <span>
        <b>{onOuvrir ? <button type="button" className="pv-ouvrir" onClick={e => { e.stopPropagation(); onOuvrir(); }} aria-label={`Ouvrir la fiche de ${nom}`}>{nom}</button> : nom}{nouveau && <span className="ia-nouveau" title="Trouvé par la découverte automatique (IA) cette semaine"><IconeIa taille={14} />Nouveau</span>}</b>
        <small>{categorie(cat)}</small>
      </span>
    </div>
  );
}

/** Score 0-100 : vert à partir de 70, or de 40 à 69, gris en dessous. */
export function ScoreProspect({ score }: { score: number | null }) {
  if (score == null) return <span className="discret">—</span>;
  const s = Math.round(score);
  const palier = s >= 70 ? 'fort' : s >= 40 ? 'moyen' : 'neutre';
  return <div className={'pv-score pv-palier-' + palier}><span className="pv-score-piste"><span style={{ width: s + '%' }} /></span><b>{s}</b></div>;
}

/** Numéros de page à afficher : la première, la dernière et les voisines de la page courante, avec « … » entre. */
function numerosPages(page: number, total: number): (number | null)[] {
  const garder = new Set([0, total - 1, page - 1, page, page + 1].filter(n => n >= 0 && n < total));
  const tries = [...garder].sort((a, b) => a - b);
  return tries.flatMap((n, i) => (i > 0 && n - tries[i - 1] > 1 ? [null, n] : [n]));
}

export function PaginationProspects({ page, total, parPage, onPage }: { page: number; total: number; parPage: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / parPage));
  if (total <= parPage) return null;
  return (
    <nav className="pv-pagination" aria-label="Pagination des prospects">
      <span className="pv-pagination-info" role="status">{page * parPage + 1}–{Math.min(total, (page + 1) * parPage)} sur <b>{total}</b> prospects</span>
      <div className="pv-pagination-pages">
        <button type="button" className="pv-page fleche" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Page précédente">‹</button>
        {numerosPages(page, pages).map((n, i) => n == null
          ? <span key={'e' + i} className="pv-page-ellipse">…</span>
          : <button type="button" key={n} className={'pv-page' + (n === page ? ' active' : '')} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n + 1}</button>)}
        <button type="button" className="pv-page fleche" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Page suivante">›</button>
      </div>
    </nav>
  );
}
