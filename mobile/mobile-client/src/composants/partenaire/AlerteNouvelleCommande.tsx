import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressionnable, useEvenementsCommandes } from '@fleetpulse/shared';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CP, FP } from './InterfacePartenaire';
import { usePreferencesPartenaire } from './PreferencesPartenaire';

const SON = require('../../../assets/nouvelle-commande.wav');

export function AlerteNouvelleCommande() {
  const { preferences, pret } = usePreferencesPartenaire();
  const marges = useSafeAreaInsets();
  const [file, setFile] = useState<number[]>([]);
  const [erreurSon, setErreurSon] = useState(false);
  const recus = useRef(new Set<number>());
  const modeAudio = useRef<Promise<void>>(Promise.resolve());
  const sonAutorise = useRef(false);
  const son = useAudioPlayer(SON);

  useEffect(() => {
    modeAudio.current = setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' });
    void modeAudio.current.catch(() => setErreurSon(true));
  }, []);

  useEffect(() => {
    sonAutorise.current = pret && preferences.son;
    if (!sonAutorise.current) son.pause();
  }, [pret, preferences.son, son]);

  useEvenementsCommandes(e => {
    if (e.ancien !== null) { setFile(avant => avant.filter(id => id !== e.commandeId)); return; }
    if (recus.current.has(e.commandeId)) return;
    recus.current.add(e.commandeId);
    setFile(avant => [...avant, e.commandeId]);
    if (AppState.currentState !== 'active') return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (sonAutorise.current) {
      void modeAudio.current.then(async () => {
        await son.seekTo(0);
        if (sonAutorise.current && AppState.currentState === 'active') son.play();
      }).catch(() => setErreurSon(true));
    }
  });

  if (!file.length) return null;

  return (
    <View style={[styles.banniere, { top: marges.top + 8 }]}>
      <Pressionnable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir la nouvelle commande ${file[0]}`}
        onPress={() => {
          const id = file[0];
          setFile(avant => avant.slice(1));
          router.push(`/partenaire/commande/${id}`);
        }}
        style={styles.principal}
      >
        <View style={styles.cloche}>
          <Ionicons name="notifications" size={20} color={CP.encre} />
        </View>
        <View style={{ flex: 1 }} accessibilityLiveRegion="assertive">
          <Text style={styles.titre}>
            {file.length > 1 ? `${file.length} nouvelles commandes` : 'Nouvelle commande reçue'}
          </Text>
          <Text style={styles.sous}>
            {erreurSon ? 'Son indisponible · touchez pour ouvrir' : 'Touchez pour répondre maintenant'}
          </Text>
        </View>
      </Pressionnable>
      <Pressionnable
        accessibilityRole="button"
        accessibilityLabel="Masquer cette alerte, la commande reste dans Commandes"
        onPress={() => setFile(avant => avant.slice(1))}
        style={styles.fermer}
      >
        <Ionicons name="close" size={20} color="#FFFFFF" />
      </Pressionnable>
    </View>
  );
}

const styles = StyleSheet.create({
  banniere: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 30,
    borderRadius: 22,
    backgroundColor: CP.encre,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  principal: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cloche: { width: 40, height: 40, borderRadius: 20, backgroundColor: CP.ambre, alignItems: 'center', justifyContent: 'center' },
  titre: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 15 },
  sous: { color: '#B9BCC2', fontSize: 12.5, marginTop: 1 },
  fermer: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
