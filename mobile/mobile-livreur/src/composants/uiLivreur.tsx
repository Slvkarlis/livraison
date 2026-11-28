import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressionnable } from '@fleetpulse/shared';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, initialesNom, teinteNom } from '../theme';

export type NomIcone = keyof typeof Ionicons.glyphMap;

/** Pastille semantique respectant la regle du role unique (DESIGN.md). */
export function Etiquette({
  texte,
  icone,
  ton = 'neutre',
}: {
  texte: string;
  icone?: NomIcone;
  ton?: 'neutre' | 'ambre' | 'vert' | 'violet' | 'erreur' | 'encre';
}) {
  const palette = {
    neutre: [C.fond, C.doux],
    ambre: [C.ambreClair, C.ambreFonce],
    vert: [C.vertClair, C.vert],
    violet: [C.violetClair, C.violet],
    erreur: [C.erreurFond, C.erreur],
    encre: [C.encre, '#FFFFFF'],
  }[ton];

  return (
    <View style={[styles.etiquette, { backgroundColor: palette[0] }]}>
      {icone ? <Ionicons name={icone} size={13} color={palette[1]} /> : null}
      <Text style={[styles.etiquetteTexte, { color: palette[1] }]}>{texte}</Text>
    </View>
  );
}

/** Vignette coloree stable pour un commerce ou un client, inspiree de VignetteCommerce. */
export function VignetteLieu({
  nom,
  type = 'commerce',
  taille = 48,
}: {
  nom: string;
  type?: 'commerce' | 'client' | 'quartier';
  taille?: number;
}) {
  const couleur = type === 'quartier' ? C.violet : teinteNom(nom);
  const icone: NomIcone = type === 'quartier' ? 'people' : type === 'client' ? 'home' : 'storefront';
  return (
    <View
      style={{
        width: taille,
        height: taille,
        borderRadius: Math.round(taille * 0.28),
        backgroundColor: couleur,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontFamily: F.titre, fontWeight: '900', fontSize: Math.round(taille * 0.34), letterSpacing: -0.4 }}>
        {initialesNom(nom)}
      </Text>
      <View
        style={[
          styles.vignetteBadge,
          {
            width: Math.round(taille * 0.4),
            height: Math.round(taille * 0.4),
            borderRadius: Math.round(taille * 0.2),
          },
        ]}
      >
        <Ionicons name={icone} size={Math.round(taille * 0.21)} color={couleur} />
      </View>
    </View>
  );
}

/** Barre de segments compacte pour separer clairement les vues sans alourdir l'ecran. */
export function Segments<K extends string>({
  options,
  valeur,
  onChange,
}: {
  options: { cle: K; libelle: string; compteur?: number }[];
  valeur: K;
  onChange: (cle: K) => void;
}) {
  return (
    <View style={styles.segments} accessibilityRole="tablist">
      {options.map((opt) => {
        const actif = opt.cle === valeur;
        return (
          <Pressionnable
            key={opt.cle}
            accessibilityRole="button"
            accessibilityLabel={`${opt.libelle}${opt.compteur != null ? ` (${opt.compteur})` : ''}${actif ? ', sélectionné' : ''}`}
            onPress={() => onChange(opt.cle)}
            style={[styles.segment, actif && styles.segmentActif]}
          >
            <Text style={[styles.segmentTexte, actif && styles.segmentTexteActif]} numberOfLines={1}>
              {opt.libelle}
            </Text>
            {opt.compteur != null ? (
              <View style={[styles.segmentCompteur, actif && styles.segmentCompteurActif]}>
                <Text style={[styles.segmentCompteurTexte, actif && styles.segmentCompteurTexteActif]}>
                  {opt.compteur}
                </Text>
              </View>
            ) : null}
          </Pressionnable>
        );
      })}
    </View>
  );
}

/**
 * Bouton d'action calibre au standard Glovo / DESIGN.md :
 * - 'engagement' (vert #1F7A4D) : l'unique action qui engage sur l'ecran (Accepter, Scanner, Valider)
 * - 'ambre' (#F2B233) : action principale neutre (Se connecter, Devenir disponible)
 * - 'secondaire' : contour doux sur surface blanche
 * - 'fantome' : lien discret sans cadre lourd
 */
export function BoutonAction({
  titre,
  onPress,
  ton = 'engagement',
  icone,
  chargement = false,
  desactive = false,
  compact = false,
  style,
}: {
  titre: string;
  onPress: () => void;
  ton?: 'engagement' | 'ambre' | 'secondaire' | 'fantome' | 'dangerDoux';
  icone?: NomIcone;
  chargement?: boolean;
  desactive?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const inactif = desactive || chargement;
  const config = {
    engagement: { fond: C.vert, texte: '#FFFFFF', bord: C.vert, ombre: true },
    ambre: { fond: C.ambre, texte: C.encre, bord: C.ambre, ombre: true },
    secondaire: { fond: C.surface, texte: C.encre, bord: C.ligne, ombre: false },
    fantome: { fond: 'transparent', texte: C.ambreFonce, bord: 'transparent', ombre: false },
    dangerDoux: { fond: C.erreurFond, texte: C.erreur, bord: 'transparent', ombre: false },
  }[ton];

  return (
    <Pressionnable
      accessibilityRole="button"
      accessibilityLabel={titre}
      disabled={inactif}
      onPress={onPress}
      style={[
        styles.bouton,
        compact && styles.boutonCompact,
        {
          backgroundColor: config.fond,
          borderColor: config.bord,
          borderWidth: ton === 'secondaire' ? 1.5 : 0,
          opacity: inactif ? 0.48 : 1,
        },
        config.ombre && !inactif ? styles.boutonOmbre : null,
        style,
      ]}
    >
      {chargement ? (
        <ActivityIndicator color={config.texte} />
      ) : (
        <View style={styles.boutonContenu}>
          {icone ? <Ionicons name={icone} size={compact ? 17 : 20} color={config.texte} /> : null}
          <Text style={[styles.boutonTexte, compact && styles.boutonTexteCompact, { color: config.texte }]}>
            {titre}
          </Text>
        </View>
      )}
    </Pressionnable>
  );
}

/** Carte blanche epuree avec bordure subtile et ombre douce. */
export function CarteBlanche({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.carte, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  etiquette: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  etiquetteTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 12,
  },
  vignetteBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  segments: {
    flexDirection: 'row',
    backgroundColor: C.surfaceDouce,
    borderRadius: 18,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  segmentActif: {
    backgroundColor: C.surface,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentTexte: {
    fontFamily: F.fort,
    fontWeight: '700',
    fontSize: 14,
    color: C.doux,
  },
  segmentTexteActif: {
    color: C.encre,
    fontWeight: '800',
  },
  segmentCompteur: {
    minWidth: 22,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: 'rgba(21,23,26,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentCompteurActif: {
    backgroundColor: C.ambre,
  },
  segmentCompteurTexte: {
    fontSize: 11.5,
    fontWeight: '800',
    color: C.doux,
    fontVariant: ['tabular-nums'],
  },
  segmentCompteurTexteActif: {
    color: C.encre,
  },
  bouton: {
    minHeight: 56,
    borderRadius: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boutonCompact: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
  },
  boutonOmbre: {
    shadowColor: '#15171A',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  boutonContenu: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  boutonTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 15.5,
    textAlign: 'center',
  },
  boutonTexteCompact: {
    fontSize: 14,
  },
  carte: {
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: C.ligne,
    shadowColor: '#15171A',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
});
