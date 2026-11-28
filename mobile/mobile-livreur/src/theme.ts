import type { Theme } from '@fleetpulse/shared';

/**
 * Palette unifiee FleetPulse (alignee sur DESIGN.md de l'ecosysteme mobile) :
 * - Base claire et chaude (#F5F4F0 / #FFFFFF) tres lisible en plein soleil comme de soir
 * - Ambre de marque (#F2B233) et Graphite (#15171A)
 * - Vert action (#1F7A4D) reserve a l'engagement (Accepter, Valider, En service)
 * - Violet (#6D28D9) reserve exclusivement aux livraisons de quartier
 */
export const C = {
  fond: '#F5F4F0',
  surface: '#FFFFFF',
  surfaceDouce: '#ECEBE6',
  encre: '#15171A',
  doux: '#6B6F76',
  ligne: '#E7E5DF',
  ambre: '#F2B233',
  ambreFonce: '#B7791F',
  ambreClair: '#FDF3DC',
  cremePastille: '#FFF4D6',
  vert: '#1F7A4D',
  vertClair: '#E3F4EA',
  violet: '#6D28D9',
  violetBanniere: '#5B2BC2',
  violetClair: '#EFE9FF',
  erreur: '#C8312B',
  erreurFond: '#FBE9E7',
} as const;

/** Polices des titres (Nunito chargee au demarrage) ; le corps reste en police systeme. */
export const F = {
  titre: 'Nunito_900Black',
  fort: 'Nunito_800ExtraBold',
  gras: 'Nunito_700Bold',
} as const;

export const theme: Theme = {
  sombre: false,
  fond: C.fond,
  surface: C.surface,
  surfaceAlt: '#F8F7F3',
  texte: C.encre,
  secondaire: C.doux,
  bordure: C.ligne,
  accent: C.ambre,
  surAccent: C.encre,
  accentDoux: C.ambreClair,
  erreur: C.erreur,
  erreurFond: C.erreurFond,
  succes: C.vert,
  rayon: 18,
  ombre: true,
};

const TEINTES = ['#F2B233', '#E07A5F', '#3D8B6E', '#5B7FD6', '#9B6BD6', '#D9774B', '#2F9BB3', '#C9567A'];

export function teinteNom(nom: string): string {
  let h = 0;
  for (const ch of nom) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TEINTES[h % TEINTES.length]!;
}

export function initialesNom(nom: string): string {
  return (
    nom
      .replace(/[·\-–]/g, ' ')
      .split(/\s+/)
      .filter((m) => m.length > 2 || /^[A-Z]/.test(m))
      .slice(0, 2)
      .map((m) => m[0]!.toUpperCase())
      .join('') || nom.slice(0, 2).toUpperCase()
  );
}
