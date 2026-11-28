import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * Illustrations vectorielles FleetPulse (pas de photos dans les donnees) : formes rondes, aplats,
 * un contour graphite fin. Dessinees pour l'app, sans reprendre l'imagerie d'une autre marque.
 */
const ENCRE = '#2A2420', TRAIT = 2.2;

export type SujetPlat = 'bol' | 'salade' | 'galette' | 'boisson' | 'triangle' | 'pain' | 'sac' | 'flacon' | 'assiette';
export type SujetCategorie = 'Restaurant' | 'Épicerie' | 'Boulangerie' | 'Pharmacie' | 'Boutique' | 'Tout';

/** Sujet d'illustration d'un produit d'apres son nom (Couscous -> bol, Citronnade -> boisson...). */
export function sujetDuPlat(nom: string, categorie?: string): SujetPlat {
  const n = `${nom} ${categorie ?? ''}`.toLowerCase();
  if (/salade|mechouia|légume|legume/.test(n)) return 'salade';
  if (/sandwich|malfouf|chapati|wrap|kebab|makloub|tacos/.test(n)) return 'galette';
  if (/citronnade|jus|boisson|soda|eau|café|cafe|thé|the |lait/.test(n)) return 'boisson';
  if (/brik|pizza|crêpe|crepe|fricass/.test(n)) return 'triangle';
  if (/pain|croissant|baguette|gâteau|gateau|patisserie|pâtisserie|boulang/.test(n)) return 'pain';
  if (/pharma|sirop|crème|creme|soin|beaut/.test(n)) return 'flacon';
  if (/épicerie|epicerie|aliment|riz|pâtes|pates|huile|course/.test(n)) return 'sac';
  if (/couscous|ma9arouna|makarouna|pâtes|ojja|lablabi|soupe|chorba|tajine|riz|menu|plat/.test(n)) return 'bol';
  return 'assiette';
}

export function sujetDeCategorie(cle: string): SujetCategorie {
  return (['Restaurant', 'Épicerie', 'Boulangerie', 'Pharmacie', 'Boutique'] as const).find(c => c === cle) ?? 'Tout';
}

/** Dessin d'un plat ou d'un objet, cadre 100 x 100. */
export function Plat({ sujet, taille = 64, style }: { sujet: SujetPlat; taille?: number; style?: StyleProp<ViewStyle> }) {
  return <Svg width={taille} height={taille} viewBox="0 0 100 100" style={style}>{DESSINS[sujet]}</Svg>;
}

const vapeur = <G stroke={ENCRE} strokeWidth={TRAIT} strokeLinecap="round" fill="none" opacity={0.55}>
  <Path d="M40 18c-4 5 4 8 0 13" /><Path d="M52 14c-4 5 4 8 0 13" /><Path d="M64 18c-4 5 4 8 0 13" />
</G>;

const DESSINS: Record<SujetPlat, React.ReactNode> = {
  bol: <G>
    {vapeur}
    <Ellipse cx="52" cy="50" rx="34" ry="11" fill="#F6D27A" stroke={ENCRE} strokeWidth={TRAIT} />
    <Circle cx="40" cy="47" r="5" fill="#D9542B" stroke={ENCRE} strokeWidth={1.6} /><Circle cx="56" cy="45" r="4.5" fill="#3E8E5A" stroke={ENCRE} strokeWidth={1.6} />
    <Circle cx="66" cy="50" r="4" fill="#E9893C" stroke={ENCRE} strokeWidth={1.6} /><Rect x="47" y="49" width="9" height="5" rx="2.5" fill="#C9822B" stroke={ENCRE} strokeWidth={1.6} />
    <Path d="M18 50c0 22 15 32 34 32s34-10 34-32" fill="#2F6FB0" stroke={ENCRE} strokeWidth={TRAIT} />
    <Path d="M26 62c8 8 44 8 52 0" stroke="#FFFFFF" strokeWidth={2} fill="none" opacity={0.6} />
    <Rect x="38" y="82" width="28" height="6" rx="3" fill="#1F4F82" stroke={ENCRE} strokeWidth={TRAIT} />
  </G>,
  salade: <G>
    <Path d="M18 52c0 20 15 30 34 30s34-10 34-30z" fill="#FFFFFF" stroke={ENCRE} strokeWidth={TRAIT} />
    <Circle cx="34" cy="46" r="11" fill="#6CBF5B" stroke={ENCRE} strokeWidth={TRAIT} /><Circle cx="52" cy="40" r="12" fill="#3E8E5A" stroke={ENCRE} strokeWidth={TRAIT} />
    <Circle cx="70" cy="46" r="10" fill="#6CBF5B" stroke={ENCRE} strokeWidth={TRAIT} /><Circle cx="44" cy="50" r="6" fill="#E2483A" stroke={ENCRE} strokeWidth={1.8} />
    <Circle cx="62" cy="52" r="5" fill="#F2B233" stroke={ENCRE} strokeWidth={1.8} /><Circle cx="54" cy="56" r="4" fill="#2A2420" />
  </G>,
  galette: <G>
    <Path d="M20 64 62 22c10 6 16 12 18 20L38 84c-8-2-14-10-18-20z" fill="#F1DDB2" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Path d="M62 22c10 6 16 12 18 20l-6 6c-3-8-9-14-18-20z" fill="#E7C78D" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Path d="M56 30 72 46" stroke="#D9542B" strokeWidth={5} strokeLinecap="round" /><Path d="M52 36 66 50" stroke="#3E8E5A" strokeWidth={4} strokeLinecap="round" />
    <G stroke="#C69A57" strokeWidth={1.6}><Path d="M30 62 44 76" /><Path d="M36 56 50 70" /><Path d="M42 50 56 64" /></G>
  </G>,
  boisson: <G>
    <Path d="M30 26h40l-6 62H36z" fill="#FFF1B8" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Path d="M32 44h36l-4 44H36z" fill="#F2D23A" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Circle cx="70" cy="28" r="11" fill="#9BD36A" stroke={ENCRE} strokeWidth={TRAIT} /><Path d="M64 28h12M70 22v12" stroke={ENCRE} strokeWidth={1.6} />
    <Path d="M50 26 58 8" stroke="#D9542B" strokeWidth={4} strokeLinecap="round" />
    <Circle cx="44" cy="62" r="3" fill="#FFFFFF" /><Circle cx="54" cy="72" r="2.5" fill="#FFFFFF" />
  </G>,
  triangle: <G>
    <Path d="M16 76 50 18l34 58z" fill="#E9A447" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Path d="M28 68 50 30l22 38z" fill="#F4C978" stroke={ENCRE} strokeWidth={1.6} strokeLinejoin="round" />
    <Circle cx="48" cy="56" r="4" fill="#D9542B" /><Circle cx="56" cy="62" r="3" fill="#3E8E5A" /><Circle cx="42" cy="64" r="3" fill="#F6E3A1" />
    <Ellipse cx="50" cy="84" rx="30" ry="5" fill="#2A2420" opacity={0.12} />
  </G>,
  pain: <G>
    <Path d="M16 60c6-22 22-34 34-34s28 12 34 34c-6 8-20 14-34 14S22 68 16 60z" fill="#E6A85C" stroke={ENCRE} strokeWidth={TRAIT} />
    <G stroke={ENCRE} strokeWidth={1.8} fill="none" strokeLinecap="round"><Path d="M34 36c4 10 4 22 0 32" /><Path d="M50 30c4 12 4 28 0 40" /><Path d="M66 36c-4 10-4 22 0 32" /></G>
    <Ellipse cx="50" cy="84" rx="32" ry="5" fill="#2A2420" opacity={0.12} />
  </G>,
  sac: <G>
    <Path d="M30 22c3 6 8 10 14 12l-4-16zM60 16l-6 18c6-2 12-8 14-14z" fill="#6CBF5B" stroke={ENCRE} strokeWidth={1.8} strokeLinejoin="round" />
    <Rect x="54" y="10" width="8" height="34" rx="4" fill="#E6A85C" stroke={ENCRE} strokeWidth={1.8} transform="rotate(18 58 27)" />
    <Path d="M24 36h52l-5 50H29z" fill="#C98A54" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Path d="M24 36h52v8H24z" fill="#B0743F" stroke={ENCRE} strokeWidth={TRAIT} />
    <Circle cx="50" cy="64" r="9" fill="#F2B233" stroke={ENCRE} strokeWidth={1.8} />
  </G>,
  flacon: <G>
    <Rect x="38" y="12" width="24" height="14" rx="4" fill="#2F6FB0" stroke={ENCRE} strokeWidth={TRAIT} />
    <Rect x="28" y="26" width="44" height="62" rx="12" fill="#FFFFFF" stroke={ENCRE} strokeWidth={TRAIT} />
    <Rect x="42" y="44" width="16" height="30" rx="3" fill="#3E9E73" /><Rect x="35" y="51" width="30" height="16" rx="3" fill="#3E9E73" />
  </G>,
  assiette: <G>
    <Ellipse cx="50" cy="70" rx="38" ry="12" fill="#FFFFFF" stroke={ENCRE} strokeWidth={TRAIT} />
    <Path d="M20 66c0-22 13-38 30-38s30 16 30 38z" fill="#F2B233" stroke={ENCRE} strokeWidth={TRAIT} />
    <Circle cx="50" cy="24" r="5" fill="#F2B233" stroke={ENCRE} strokeWidth={TRAIT} />
    <Path d="M32 52c3-10 9-16 16-18" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} />
  </G>,
};

/** Bulle de categorie : la categorie dessinee sur un disque clair. */
export function Categorie({ sujet, taille = 64 }: { sujet: SujetCategorie; taille?: number }) {
  if (sujet === 'Tout') return <Svg width={taille} height={taille} viewBox="0 0 100 100">
    <Rect x="20" y="20" width="26" height="26" rx="8" fill="#F2B233" stroke={ENCRE} strokeWidth={TRAIT} />
    <Circle cx="67" cy="33" r="13" fill="#3E8E5A" stroke={ENCRE} strokeWidth={TRAIT} />
    <Path d="M20 80 33 56l13 24z" fill="#D9542B" stroke={ENCRE} strokeWidth={TRAIT} strokeLinejoin="round" />
    <Rect x="54" y="54" width="26" height="26" rx="13" fill="#2F6FB0" stroke={ENCRE} strokeWidth={TRAIT} />
  </Svg>;
  const sujetPlat: SujetPlat = { Restaurant: 'bol', 'Épicerie': 'sac', Boulangerie: 'pain', Pharmacie: 'flacon', Boutique: 'sac' }[sujet] as SujetPlat;
  return <Plat sujet={sujetPlat} taille={taille} />;
}

/** Decor de couverture d'un commerce : motif de formes douces derriere le sujet principal. */
export function MotifCouverture({ couleur, largeur, hauteur }: { couleur: string; largeur: number; hauteur: number }) {
  return <Svg width={largeur} height={hauteur} viewBox={`0 0 ${largeur} ${hauteur}`} style={{ position: 'absolute' }}>
    <Circle cx={largeur * 0.82} cy={hauteur * 0.55} r={hauteur * 0.62} fill="#FFFFFF" opacity={0.22} />
    <Circle cx={largeur * 0.12} cy={hauteur * 0.1} r={hauteur * 0.35} fill="#FFFFFF" opacity={0.12} />
    <Circle cx={largeur * 0.38} cy={hauteur * 1.05} r={hauteur * 0.3} fill={couleur} opacity={0.35} />
  </Svg>;
}
