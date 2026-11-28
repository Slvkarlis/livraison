import { MessageErreur } from '@fleetpulse/shared';
import { StyleSheet, Text, View } from 'react-native';
import { CP, FP } from './InterfacePartenaire';
import { InterrupteurPartenaire } from './InterrupteurPartenaire';
import { usePreferencesPartenaire } from './PreferencesPartenaire';

export function ReglagesAlertes() {
  const { preferences, pret, enregistrement, erreur, modifier } = usePreferencesPartenaire();
  const reglages = [
    { cle: 'son', titre: 'Son des nouvelles commandes', aide: 'Respecte le mode silencieux du téléphone' },
    { cle: 'mouvementReduit', titre: 'Animations réduites', aide: 'Le réglage du système reste prioritaire' },
  ] as const;

  return (
    <View style={styles.carte}>
      <Text accessibilityRole="header" style={styles.titre}>Confort de travail</Text>
      {reglages.map((reglage, i) => (
        <View key={reglage.cle} style={[styles.ligne, i > 0 && styles.ligneSep]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.libelle}>{reglage.titre}</Text>
            <Text style={styles.aide}>{reglage.aide}</Text>
          </View>
          <InterrupteurPartenaire
            libelle={reglage.titre}
            valeur={preferences[reglage.cle]}
            desactive={!pret || enregistrement}
            onChanger={valeur => void modifier({ [reglage.cle]: valeur })}
          />
        </View>
      ))}
      <MessageErreur message={erreur} />
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 12 },
  titre: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, letterSpacing: -0.2 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 },
  ligneSep: { borderTopWidth: 1, borderTopColor: CP.ligne, paddingTop: 12 },
  libelle: { fontFamily: FP.fort, fontSize: 15, color: CP.encre },
  aide: { fontSize: 12.5, color: CP.doux, marginTop: 2 },
});
