import Ionicons from '@expo/vector-icons/Ionicons';
import { EntreeAnimee, Pressionnable, formatMontant, urlMedia, type Commerce, type Produit } from '@fleetpulse/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMarche } from '../../marche-session';
import { MotifCouverture, Plat, sujetDuPlat, type SujetPlat } from './illustrations';

/** Palette de l'app client : graphite et ambre FleetPulse, surfaces claires. */
export const C = {
  fond: '#F5F4F0', surface: '#FFFFFF', encre: '#15171A', doux: '#6B6F76', ligne: '#E7E5DF',
  ambre: '#F2B233', ambreFonce: '#B7791F', ambreClair: '#FDF3DC', vert: '#1F7A4D', vertClair: '#E3F4EA', violet: '#6D28D9', violetClair: '#EDE9FE',
};

/** Polices des titres (Nunito, chargee au demarrage) ; le texte courant reste en police systeme. */
export const F = { titre: 'Nunito_900Black', fort: 'Nunito_800ExtraBold', gras: 'Nunito_700Bold' };

type NomIcone = keyof typeof Ionicons.glyphMap;

/** Categories connues du catalogue (texte libre cote commerce) : icone et libelle d'affichage. */
export const CATEGORIES: { cle: string; libelle: string; icone: NomIcone; mots: string[] }[] = [
  { cle: 'Restaurant', libelle: 'Restaurants', icone: 'restaurant', mots: ['restaurant', 'fast', 'pizza', 'snack'] },
  { cle: 'Épicerie', libelle: 'Épiceries', icone: 'basket', mots: ['épicerie', 'epicerie', 'alimentation', 'supermarché', 'marché'] },
  { cle: 'Boulangerie', libelle: 'Boulangeries', icone: 'cafe', mots: ['boulangerie', 'pâtisserie', 'patisserie', 'café', 'cafe'] },
  { cle: 'Pharmacie', libelle: 'Santé & beauté', icone: 'medkit', mots: ['pharmacie', 'parapharmacie', 'beauté', 'beaute'] },
  { cle: 'Boutique', libelle: 'Boutiques', icone: 'bag-handle', mots: ['boutique', 'magasin', 'shop'] },
];
export function categorieDe(texte: string | null | undefined) {
  const t = (texte ?? '').toLowerCase();
  return CATEGORIES.find(c => c.mots.some(m => t.includes(m))) ?? { cle: texte ?? 'Autre', libelle: texte ?? 'Autre', icone: 'storefront' as NomIcone, mots: [] };
}

/** Couleur stable par commerce : la vignette reste reconnaissable d'une visite a l'autre. */
const TEINTES = ['#F2B233', '#E07A5F', '#3D8B6E', '#5B7FD6', '#9B6BD6', '#D9774B', '#2F9BB3', '#C9567A'];
function empreinte(nom: string): number {
  let h = 0; for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
export function teinte(nom: string): string {
  return TEINTES[empreinte(nom) % TEINTES.length];
}

const SUJETS: Record<string, SujetPlat[]> = {
  Restaurant: ['bol', 'galette', 'salade', 'triangle', 'assiette'],
  'Épicerie': ['sac', 'boisson', 'pain'],
  Boulangerie: ['pain', 'triangle', 'boisson'],
  Pharmacie: ['flacon', 'boisson'],
  Boutique: ['sac', 'flacon'],
};
export function initiales(nom: string): string {
  return nom.replace(/[·\-–]/g, ' ').split(/\s+/).filter(m => m.length > 2 || /^[A-Z]/.test(m)).slice(0, 2).map(m => m[0]!.toUpperCase()).join('') || nom.slice(0, 2).toUpperCase();
}

/**
 * Vignette de commerce : affiche le vrai logo du partenaire s'il est renseigne,
 * sinon repli automatique sur initiales colorees + pictogramme de categorie.
 */
export function VignetteCommerce({
  commerce,
  taille = 56,
  style,
}: {
  commerce: Pick<Commerce, 'nomCommerce' | 'categorie'> & { logoUrl?: string | null };
  taille?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const couleur = teinte(commerce.nomCommerce);
  const cat = categorieDe(commerce.categorie);
  const uri = urlMedia(commerce.logoUrl);
  const [uriEnEchec, setUriEnEchec] = useState<string | null>(null);

  return (
    <View style={[{ width: taille, height: taille, borderRadius: taille * 0.28, backgroundColor: couleur, alignItems: 'center', justifyContent: 'center' }, style]}>
      {uri && uri !== uriEnEchec ? (
        <Image
          source={{ uri }}
          accessibilityLabel={`Logo ${commerce.nomCommerce}`}
          onError={() => setUriEnEchec(uri)}
          style={{ width: '100%', height: '100%', borderRadius: taille * 0.28 }}
          resizeMode="cover"
        />
      ) : (
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: taille * 0.34, letterSpacing: -0.5 }}>
          {initiales(commerce.nomCommerce)}
        </Text>
      )}
      <View style={[styles.vignetteIcone, { width: taille * 0.38, height: taille * 0.38, borderRadius: taille * 0.19 }]}>
        <Ionicons name={cat.icone} size={taille * 0.2} color={couleur} />
      </View>
    </View>
  );
}

/**
 * Couverture d'un commerce : affiche sa vraie photo de couverture si renseignee,
 * sinon repli automatique sur sa couverture vectorielle FleetPulse.
 */
export function CouvertureCommerce({
  commerce,
  hauteur = 140,
  arrondi = 22,
  style,
}: {
  commerce: Pick<Commerce, 'nomCommerce' | 'categorie'> & { couvertureUrl?: string | null };
  hauteur?: number;
  arrondi?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const couleur = teinte(commerce.nomCommerce);
  const cat = categorieDe(commerce.categorie);
  const h = empreinte(commerce.nomCommerce);
  const uri = urlMedia(commerce.couvertureUrl);
  const [uriEnEchec, setUriEnEchec] = useState<string | null>(null);

  if (uri && uri !== uriEnEchec) {
    return (
      <View style={[{ height: hauteur, borderRadius: arrondi, backgroundColor: couleur, overflow: 'hidden' }, style]}>
        <Image
          source={{ uri }}
          accessibilityLabel={`Couverture ${commerce.nomCommerce}`}
          onError={() => setUriEnEchec(uri)}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(21,23,26,0.12)' }]} pointerEvents="none" />
      </View>
    );
  }

  const sujets = SUJETS[cat.cle] ?? ['assiette', 'sac'];
  const principal = sujets[h % sujets.length]!;
  const second = sujets[(h % sujets.length + 1 + (h >> 4) % (sujets.length - 1 || 1)) % sujets.length]!;
  const disque = hauteur * 0.95;
  const petit = hauteur * 0.5;
  return (
    <View style={[{ height: hauteur, borderRadius: arrondi, backgroundColor: couleur, overflow: 'hidden', justifyContent: 'center' }, style]}>
      <MotifCouverture couleur="#15171A" largeur={420} hauteur={hauteur} />
      {second !== principal ? (
        <View style={{ position: 'absolute', right: 18 + disque * 0.78, top: hauteur * 0.1, width: petit, height: petit, borderRadius: petit, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: h % 2 ? '-8deg' : '8deg' }] }}>
          <Plat sujet={second} taille={petit * 0.78} />
        </View>
      ) : null}
      <View style={{ position: 'absolute', right: 18, bottom: -hauteur * 0.08 }}>
        <View style={{ width: disque, height: disque, borderRadius: hauteur, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center' }}>
          <Plat sujet={principal} taille={hauteur * 0.7} />
        </View>
      </View>
    </View>
  );
}

/**
 * Visuel d'un produit : affiche la vraie photo du produit si fournie par le partenaire,
 * sinon repli automatique sur l'illustration vectorielle FleetPulse correspondante.
 */
export function VisuelProduit({
  produit,
  categorie,
  taille = 56,
  arrondi = 16,
  fond = C.ambreClair,
  style,
}: {
  produit: Pick<Produit, 'nom'> & { imageUrl?: string | null };
  categorie?: string;
  taille?: number;
  arrondi?: number;
  fond?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const uri = urlMedia(produit.imageUrl);
  const [uriEnEchec, setUriEnEchec] = useState<string | null>(null);

  return (
    <View style={[{ width: taille, height: taille, borderRadius: arrondi, backgroundColor: fond, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      {uri && uri !== uriEnEchec ? (
        <Image
          source={{ uri }}
          accessibilityLabel={produit.nom}
          onError={() => setUriEnEchec(uri)}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
      ) : (
        <Plat sujet={sujetDuPlat(produit.nom, categorie)} taille={Math.round(taille * 0.78)} />
      )}
    </View>
  );
}

export function Etiquette({ texte, icone, ton = 'neutre' }: { texte: string; icone?: NomIcone; ton?: 'neutre' | 'ambre' | 'vert' | 'violet' }) {
  const couleurs = { neutre: [C.fond, C.doux], ambre: [C.ambreClair, C.ambreFonce], vert: [C.vertClair, C.vert], violet: [C.violetClair, C.violet] }[ton];
  return <View style={[styles.etiquette, { backgroundColor: couleurs[0] }]}>
    {icone ? <Ionicons name={icone} size={13} color={couleurs[1]} /> : null}
    <Text style={[styles.etiquetteTexte, { color: couleurs[1] }]}>{texte}</Text>
  </View>;
}

/** Selecteur de quantite compact : la corbeille remplace « - » quand il ne reste qu'un article. */
export function Quantite({ valeur, onChanger, max = 99, min = 0, petit }: { valeur: number; onChanger: (n: number) => void; max?: number; min?: number; petit?: boolean }) {
  const corbeille = min === 0 && valeur === 1;
  const d = petit ? 32 : 42;
  return <View style={[styles.quantite, { height: d }]}>
    <Pressionnable onPress={() => onChanger(Math.max(min, valeur - 1))} disabled={valeur <= min} accessibilityRole="button" accessibilityLabel={corbeille ? 'Retirer du panier' : 'Retirer un'} style={[styles.quantiteBouton, { width: d, height: d }, valeur <= min && { opacity: 0.35 }]}>
      <Ionicons name={corbeille ? 'trash-outline' : 'remove'} size={petit ? 16 : 20} color={C.encre} />
    </Pressionnable>
    <Text style={[styles.quantiteValeur, petit && { fontSize: 14 }]}>{valeur}</Text>
    <Pressionnable onPress={() => onChanger(Math.min(max, valeur + 1))} disabled={valeur >= max} accessibilityRole="button" accessibilityLabel="Ajouter un" style={[styles.quantiteBouton, { width: d, height: d }]}>
      <Ionicons name="add" size={petit ? 16 : 20} color={C.encre} />
    </Pressionnable>
  </View>;
}

/** Barre flottante « Voir le panier », visible partout tant que le panier contient des articles. */
export function BarrePanier({ bas = 0 }: { bas?: number }) {
  const { panier, produits, commercePanier } = useMarche();
  const insets = useSafeAreaInsets();
  const nb = panier.lignes.reduce((n, l) => n + l.quantite, 0);
  if (!nb) return null;
  const total = panier.lignes.reduce((s, l) => s + (produits[l.produitId]?.prix ?? 0) * l.quantite, 0);
  return <EntreeAnimee style={[styles.barrePanier, { bottom: bas + Math.max(insets.bottom, 12) }]}>
    <Pressionnable onPress={() => router.push('/panier')} accessibilityRole="button" accessibilityLabel={`Voir le panier, ${nb} article${nb > 1 ? 's' : ''}, ${formatMontant(total)}`} style={styles.barrePanierBouton}>
      <View style={styles.barrePanierCompte}><Text style={styles.barrePanierCompteTexte}>{nb}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.barrePanierTitre}>Voir le panier</Text>
        {commercePanier ? <Text style={styles.barrePanierSous} numberOfLines={1}>{commercePanier.nomCommerce}</Text> : null}
      </View>
      <Text style={styles.barrePanierTotal}>{formatMontant(total)}</Text>
    </Pressionnable>
  </EntreeAnimee>;
}

const styles = StyleSheet.create({
  vignetteIcone: { position: 'absolute', right: -4, bottom: -4, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  etiquette: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  etiquetteTexte: { fontSize: 12, fontWeight: '700' },
  quantite: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 999, borderWidth: 1, borderColor: C.ligne },
  quantiteBouton: { alignItems: 'center', justifyContent: 'center' },
  quantiteValeur: { minWidth: 22, textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.encre },
  barrePanier: { position: 'absolute', left: 16, right: 16 },
  barrePanierBouton: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.encre, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 16,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  barrePanierCompte: { minWidth: 30, height: 30, borderRadius: 15, backgroundColor: C.ambre, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  barrePanierCompteTexte: { color: C.encre, fontWeight: '900', fontSize: 14 },
  barrePanierTitre: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  barrePanierSous: { color: '#B9BCC2', fontSize: 12, marginTop: 1 },
  barrePanierTotal: { color: C.ambre, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
});
