import Ionicons from '@expo/vector-icons/Ionicons';
import { Bouton, MessageErreur, Pressionnable, api, type Adresse } from '@fleetpulse/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AdresseChoisie } from '../../brouillon';
import { C } from './ui';

const LIBELLES: { texte: string; icone: keyof typeof Ionicons.glyphMap }[] = [
  { texte: 'Maison', icone: 'home-outline' }, { texte: 'Travail', icone: 'briefcase-outline' }, { texte: 'Autre', icone: 'location-outline' },
];

/** Feuille « Enregistrer cette adresse » : un nom court et un complement pour aider le livreur. */
export function FeuilleAdresse({ point, onFermer, onEnregistree }: {
  point: AdresseChoisie | null; onFermer: () => void; onEnregistree: (a: Adresse) => void;
}) {
  const insets = useSafeAreaInsets();
  const [libelle, setLibelle] = useState('Maison');
  const [complement, setComplement] = useState('');
  const [envoi, setEnvoi] = useState(false), [erreur, setErreur] = useState<string | null>(null);
  if (!point) return null;

  async function enregistrer() {
    if (!point) return;
    setEnvoi(true); setErreur(null);
    try {
      const adresse = [point.adresse, complement.trim()].filter(Boolean).join(' · ').slice(0, 250);
      onEnregistree(await api.sauverAdresse(null, { libelle, adresse, latitude: point.latitude, longitude: point.longitude }));
      setComplement('');
    } catch (e) { setErreur((e as Error).message); } finally { setEnvoi(false); }
  }

  return <Modal transparent animationType="slide" visible onRequestClose={onFermer}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.voile}>
      <Pressable onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer" style={StyleSheet.absoluteFill} />
      <View style={[styles.feuille, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <View style={styles.poignee} />
        <Text style={styles.titre}>Enregistrer cette adresse</Text>
        <View style={styles.adresse}>
          <Ionicons name="location" size={20} color={C.ambreFonce} />
          <Text style={styles.adresseTexte} numberOfLines={2}>{point.adresse}</Text>
        </View>
        <Text style={styles.libelleChamp}>Nom de l’adresse</Text>
        <View style={styles.choix}>
          {LIBELLES.map(l => <Pressionnable key={l.texte} onPress={() => setLibelle(l.texte)} accessibilityRole="button" accessibilityLabel={l.texte}
            style={[styles.puce, libelle === l.texte && styles.puceActive]}>
            <Ionicons name={l.icone} size={16} color={libelle === l.texte ? C.encre : C.doux} />
            <Text style={[styles.puceTexte, libelle === l.texte && { color: C.encre }]}>{l.texte}</Text>
          </Pressionnable>)}
        </View>
        <Text style={styles.libelleChamp}>Précisions pour le livreur</Text>
        <TextInput value={complement} onChangeText={setComplement} placeholder="Étage, porte, bâtiment, repère…" placeholderTextColor="#9A9EA6"
          maxLength={120} style={styles.champ} accessibilityLabel="Précisions pour le livreur" />
        <MessageErreur message={erreur} />
        <Bouton titre="Enregistrer l’adresse" chargement={envoi} onPress={() => void enregistrer()} />
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  voile: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(21,23,26,0.45)' },
  feuille: { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 12 },
  poignee: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.ligne, marginBottom: 4 },
  titre: { fontSize: 22, fontWeight: '800', color: C.encre, letterSpacing: -0.4 },
  adresse: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.ambreClair },
  adresseTexte: { flex: 1, color: C.encre, fontWeight: '600', fontSize: 15 },
  libelleChamp: { fontSize: 13, fontWeight: '700', color: C.doux, marginTop: 4 },
  choix: { flexDirection: 'row', gap: 8 },
  puce: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1.5, borderColor: C.ligne },
  puceActive: { borderColor: C.ambre, backgroundColor: C.ambreClair },
  puceTexte: { fontWeight: '700', color: C.doux },
  champ: { borderWidth: 1.5, borderColor: C.ligne, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: C.encre, backgroundColor: C.fond },
});
