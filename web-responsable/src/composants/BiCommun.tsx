import { Info } from './Info';
import { type FormEvent, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { valeurBi } from '../../../mobile/packages/shared/src/bi';
import { useSession } from '../session';
import { peutFinance, peutOperations } from '../sprint1';

function isoIlYA(jours: number): string {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function aujourdhuiIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function NavigationBi() {
  const { profil } = useSession();
  const ops = peutOperations(profil);
  const fin = peutFinance(profil);

  return (
    <nav className="bi-onglets" aria-label="Vues analytiques BI">
      {fin && (
        <NavLink to="/bi-finance" className={({ isActive }) => `bi-onglet ${isActive ? 'actif' : ''}`}>
          Finance & Rentabilité
        </NavLink>
      )}
      {ops && (
        <>
          <NavLink to="/bi-operations" className={({ isActive }) => `bi-onglet ${isActive ? 'actif' : ''}`}>
            Opérations & Zones
          </NavLink>
          <NavLink to="/bi-partenaires" className={({ isActive }) => `bi-onglet ${isActive ? 'actif' : ''}`}>
            Commerces Partenaires
          </NavLink>
          <NavLink to="/bi-coursiers" className={({ isActive }) => `bi-onglet ${isActive ? 'actif' : ''}`}>
            Performance Coursiers
          </NavLink>
        </>
      )}
    </nav>
  );
}

export function FiltresBi({ debut, fin, onDebut, onFin, onValider, chargement, children }: {
  debut: string; fin: string; onDebut: (v: string) => void; onFin: (v: string) => void;
  onValider: () => void; chargement: boolean; children?: ReactNode;
}) {
  function soumettre(e: FormEvent) {
    e.preventDefault();
    onValider();
  }

  function choisirPeriode(jours: number) {
    onDebut(isoIlYA(jours));
    onFin(aujourdhuiIso());
  }

  return (
    <form className="bi-barre-filtres" onSubmit={soumettre}>
      <div className="bi-raccourcis" role="group" aria-label="Périodes rapides">
        {[
          { l: '7 j', j: 6 },
          { l: '30 j', j: 29 },
          { l: '90 j', j: 89 },
        ].map(p => (
          <button
            key={p.l}
            type="button"
            className="bi-raccourci"
            onClick={() => choisirPeriode(p.j)}
          >
            {p.l}
          </button>
        ))}
      </div>

      <div className="bi-dates-groupe">
        <label className="bi-champ-inline">
          <span>Du</span>
          <input type="date" value={debut} max={fin} required onChange={e => onDebut(e.target.value)} />
        </label>
        <span className="bi-fleche-date" aria-hidden="true">→</span>
        <label className="bi-champ-inline">
          <span>Au</span>
          <input type="date" value={fin} min={debut} required onChange={e => onFin(e.target.value)} />
        </label>
        {children}
      </div>

      <button className="bouton compact" disabled={chargement} style={{ marginLeft: 'auto', height: 40, padding: '0 18px' }}>
        {chargement ? 'Actualisation…' : 'Actualiser la vue'}
      </button>
    </form>
  );
}

export function Indicateur({
  titre,
  valeur,
  unite = '',
  legende,
  ton = 'neutre',
  vedette = false,
  info,
}: {
  info?: string;
  titre: string;
  valeur: number | null;
  unite?: string;
  legende: string;
  ton?: 'neutre' | 'succes' | 'danger' | 'accent' | 'violet';
  vedette?: boolean;
}) {
  const negatif = typeof valeur === 'number' && valeur < 0;
  const tonFinal = negatif && ton === 'neutre' ? 'danger' : ton;

  return (
    <article className={`bi-kpi ${vedette ? 'bi-kpi-vedette' : ''}`} data-ton={tonFinal}>
      <div className="bi-kpi-haut">
        <span className="bi-kpi-titre">{titre}{info && <Info texte={info} />}</span>
        <span className="bi-kpi-point" aria-hidden="true" />
      </div>
      <strong className="bi-kpi-valeur">{valeurBi(valeur, unite)}</strong>
      <p className="bi-kpi-note">{legende}</p>
    </article>
  );
}
