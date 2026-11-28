import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressionnable } from '@fleetpulse/shared';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, F } from '../../theme';
import { BoutonAction } from '../uiLivreur';

// US-2B9 & US-306 : lecteur QR plein ecran epure
export function ScannerQr({
  consigne = 'Placez le QR code dans le cadre',
  onScan,
  onFermer,
}: {
  consigne?: string;
  onScan: (contenu: string) => void;
  onFermer: () => void;
}) {
  const [permission, demanderPermission] = useCameraPermissions();
  const dejaLu = useRef(false);

  if (!permission) return <View style={styles.page} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.page, styles.centre]}>
        <View style={styles.iconePermission}>
          <Ionicons name="camera-outline" size={32} color={C.ambreFonce} />
        </View>
        <Text style={styles.titrePermission}>Accès à l’appareil photo requis</Text>
        <Text style={styles.textePermission}>
          Autorisez la caméra pour scanner instantanément le QR code, ou utilisez le code à 6 caractères.
        </Text>
        <BoutonAction
          titre="Autoriser la caméra"
          icone="camera"
          ton="engagement"
          onPress={() => void demanderPermission()}
          style={{ alignSelf: 'stretch' }}
        />
        <BoutonAction
          titre="Saisir le code manuellement"
          ton="secondaire"
          onPress={onFermer}
          style={{ alignSelf: 'stretch' }}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.page}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={(resultat) => {
          if (dejaLu.current) return;
          dejaLu.current = true;
          onScan(resultat.data);
        }}
      />
      <SafeAreaView style={styles.surcouche} pointerEvents="box-none">
        <View style={styles.haut}>
          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel="Fermer le lecteur QR"
            onPress={onFermer}
            style={styles.fermer}
          >
            <Ionicons name="close" size={22} color={C.encre} />
          </Pressionnable>
          <View style={styles.pastilleConsigne}>
            <Ionicons name="qr-code-outline" size={16} color={C.ambre} />
            <Text style={styles.consigne}>{consigne}</Text>
          </View>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.cible} />

        <BoutonAction
          titre="Saisir le code à la place"
          icone="keypad-outline"
          ton="secondaire"
          onPress={onFermer}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centre: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 14,
    backgroundColor: C.fond,
  },
  iconePermission: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.ambreClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titrePermission: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 22,
    color: C.encre,
    textAlign: 'center',
  },
  textePermission: {
    fontSize: 15,
    color: C.doux,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  surcouche: {
    flex: 1,
    justifyContent: 'space-between',
    padding: 20,
  },
  haut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  fermer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleConsigne: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(21,23,26,0.82)',
  },
  consigne: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  cible: {
    alignSelf: 'center',
    width: 244,
    height: 244,
    borderRadius: 28,
    borderWidth: 3.5,
    borderColor: C.ambre,
  },
});
