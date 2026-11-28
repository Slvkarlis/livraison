import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CP, FP } from './InterfacePartenaire';

export function Puce({
  libelle,
  actif,
  compteur,
  desactive = false,
  compact = false,
  onPress,
}: {
  libelle: string;
  actif: boolean;
  compteur?: number;
  desactive?: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${libelle}${compteur !== undefined ? `, ${compteur}` : ''}`}
      accessibilityState={{ selected: actif, disabled: desactive }}
      aria-selected={actif}
      disabled={desactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.puce,
        compact && styles.puceCompacte,
        actif ? styles.puceActive : styles.puceInactive,
        desactive && { opacity: 0.45 },
        pressed && !desactive && { opacity: 0.82 },
      ]}
    >
      <Text style={[styles.texte, compact && { fontSize: 13 }, actif ? { color: '#FFFFFF' } : { color: CP.encre }]}>
        {libelle}
      </Text>
      {compteur !== undefined ? (
        <View style={[styles.badge, actif ? { backgroundColor: CP.ambre } : { backgroundColor: CP.fond }]}>
          <Text style={[styles.badgeTexte, { color: CP.encre }]}>{compteur}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  puce: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  puceCompacte: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  puceActive: {
    backgroundColor: CP.encre,
    borderColor: CP.encre,
  },
  puceInactive: {
    backgroundColor: CP.surface,
    borderColor: CP.ligne,
  },
  texte: {
    fontFamily: FP.fort,
    fontSize: 13.5,
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTexte: {
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
});
