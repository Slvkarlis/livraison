import { Pressable, StyleSheet, View } from 'react-native';
import { CP } from './InterfacePartenaire';

/** Zone tactile confortable (56 × 44 dp), curseur blanc net sur piste ambre/grise. */
export function InterrupteurPartenaire({
  libelle,
  valeur,
  desactive = false,
  onChanger,
}: {
  libelle: string;
  valeur: boolean;
  desactive?: boolean;
  onChanger: (valeur: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={libelle}
      accessibilityState={{ checked: valeur, disabled: desactive }}
      aria-checked={valeur}
      disabled={desactive}
      onPress={() => onChanger(!valeur)}
      style={({ pressed }) => [
        styles.zone,
        desactive && { opacity: 0.45 },
        pressed && !desactive && { opacity: 0.82 },
      ]}
    >
      <View style={[styles.piste, { backgroundColor: valeur ? CP.vert : '#D5D4CE', alignItems: valeur ? 'flex-end' : 'flex-start' }]}>
        <View style={styles.curseur} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  zone: { minWidth: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  piste: { width: 50, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  curseur: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
