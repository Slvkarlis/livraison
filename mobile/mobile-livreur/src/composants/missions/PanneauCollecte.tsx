import Ionicons from '@expo/vector-icons/Ionicons';
import { Champ, GlisserPourConfirmer, MessageErreur, Pressionnable, api, type Mission } from '@fleetpulse/shared';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { envoyerOuGarder, useActionsEnAttente } from '../horsLigne';
import { BoutonAction, CarteBlanche } from '../uiLivreur';
import { ScannerQr } from './ScannerQr';

const LONGUEUR_CODE = 6;

// US-2B9 : collecte epuree — 1 bouton principal (Scanner QR) + saisie manuelle repliable a la demande
export function PanneauCollecte({
  missionId,
  onCollectee,
}: {
  missionId: number;
  onCollectee: (mission: Mission) => void;
}) {
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [saisieManuelle, setSaisieManuelle] = useState(false);
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const enAttente = useActionsEnAttente(missionId).some((a) => a.type === 'collecte');

  async function confirmer(contenu: string) {
    setScannerOuvert(false);
    setEnvoi(true);
    setErreur(null);
    try {
      // Sans réseau : le scan est gardé sur le téléphone et envoyé au retour de la connexion (horsLigne.tsx)
      const resultat = await envoyerOuGarder('collecte', missionId, { code: contenu }, () => api.confirmerCollecte(missionId, contenu));
      if (resultat !== 'en-attente') onCollectee(resultat);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Collecte impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  const codeComplet = code.replace(/\s/g, '').length === LONGUEUR_CODE;

  return (
    <CarteBlanche style={styles.carte}>
      <View style={styles.entete}>
        <View style={styles.icone}>
          <Ionicons name="cube-outline" size={20} color={C.ambreFonce} />
        </View>
        <View style={styles.corpsEntete}>
          <Text style={styles.titre}>Récupérer la commande</Text>
          <Text style={styles.aide}>Scannez le QR collé sur le sac préparé par le commerçant.</Text>
        </View>
      </View>

      <MessageErreur message={erreur} />

      {enAttente ? (
        <View style={styles.attente} accessibilityRole="alert">
          <Ionicons name="cloud-offline-outline" size={18} color={C.ambreFonce} />
          <Text style={styles.attenteTexte}>Scan enregistré sans réseau : il sera envoyé automatiquement. Vous pouvez partir vers le client.</Text>
        </View>
      ) : null}

      <BoutonAction
        titre="Scanner le QR du colis"
        icone="qr-code-outline"
        ton="engagement"
        chargement={envoi && !code}
        onPress={() => {
          setErreur(null);
          setScannerOuvert(true);
        }}
      />

      <Pressionnable
        accessibilityRole="button"
        accessibilityLabel="Saisir le code imprimé manuellement"
        onPress={() => setSaisieManuelle((v) => !v)}
        style={styles.basculeCode}
      >
        <Ionicons name="keypad-outline" size={16} color={C.ambreFonce} />
        <Text style={styles.basculeTexte}>
          {saisieManuelle ? 'Masquer la saisie du code' : 'QR illisible ? Saisir le code à 6 caractères'}
        </Text>
        <Ionicons name={saisieManuelle ? 'chevron-up' : 'chevron-down'} size={16} color={C.ambreFonce} />
      </Pressionnable>

      {saisieManuelle ? (
        <View style={styles.blocManuel}>
          <Champ
            libelle="Code imprimé sous le QR"
            value={code}
            onChangeText={(texte) => setCode(texte.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={LONGUEUR_CODE + 1}
            placeholder="EX. K7Q2MX"
            editable={!envoi}
          />
          <GlisserPourConfirmer
            libelle={codeComplet ? 'Glisser : colis récupéré' : 'Saisissez les 6 caractères'}
            chargement={envoi && !!code}
            desactive={!codeComplet}
            onConfirmer={() => void confirmer(code)}
            icone={<Ionicons name="cube" size={22} color={codeComplet ? C.encre : C.doux} />}
          />
        </View>
      ) : null}

      <Modal visible={scannerOuvert} animationType="slide" onRequestClose={() => setScannerOuvert(false)}>
        <ScannerQr
          consigne="Visez le QR sur l’étiquette du colis"
          onScan={(contenu) => void confirmer(contenu)}
          onFermer={() => {
            setScannerOuvert(false);
            setSaisieManuelle(true);
          }}
        />
      </Modal>
    </CarteBlanche>
  );
}

const styles = StyleSheet.create({
  attente: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 14, backgroundColor: C.ambreClair },
  attenteTexte: { flex: 1, fontSize: 13.5, color: C.encre, lineHeight: 19 },
  carte: {
    gap: 14,
  },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icone: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.ambreClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corpsEntete: {
    flex: 1,
    gap: 2,
  },
  titre: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 18,
    color: C.encre,
    letterSpacing: -0.2,
  },
  aide: {
    fontSize: 13.5,
    color: C.doux,
    lineHeight: 19,
  },
  basculeCode: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    backgroundColor: C.fond,
    paddingHorizontal: 12,
  },
  basculeTexte: {
    fontFamily: F.fort,
    fontWeight: '700',
    fontSize: 13,
    color: C.ambreFonce,
  },
  blocManuel: {
    paddingTop: 4,
    gap: 6,
  },
});
