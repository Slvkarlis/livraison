import Ionicons from '@expo/vector-icons/Ionicons';
import { MessageErreur, Pressionnable, api, useConfiguration, type Adresse } from '@fleetpulse/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { definirAdresse, useAdresseChoisie } from '../brouillon';
import { FeuilleAdresse } from '../composants/client/FeuilleAdresse';
import { ADRESSES_DEMO, adresseDe, positionActuelle } from '../composants/client/localisation';
import { C } from '../composants/client/ui';
import { useMarche } from '../marche-session';

const ICONES: Record<string, keyof typeof Ionicons.glyphMap> = { Maison: 'home', Travail: 'briefcase' };

/** Choix de l'adresse de livraison : un geste pour changer, ajouter par la position ou sur la carte. */
export default function Adresses() {
  const insets = useSafeAreaInsets();
  const { demonstration } = useConfiguration();
  const { adresses, adresse, choisirAdresse, rechargerAdresses } = useMarche();
  const point = useAdresseChoisie();
  const [occupe, setOccupe] = useState<string | null>(null), [erreur, setErreur] = useState<string | null>(null);

  function choisir(a: Adresse) { choisirAdresse(a.id); router.back(); }
  async function enregistree(a: Adresse) { definirAdresse(null); await rechargerAdresses(); choisir(a); }
  async function maPosition() {
    setOccupe('position'); setErreur(null);
    try { const p = await positionActuelle(); definirAdresse({ adresse: await adresseDe(p), ...p }); }
    catch (e) { setErreur((e as Error).message); } finally { setOccupe(null); }
  }
  async function supprimer(a: Adresse) {
    setOccupe('suppr' + a.id); setErreur(null);
    try { await api.supprimerAdresse(a.id); await rechargerAdresses(); } catch (e) { setErreur((e as Error).message); } finally { setOccupe(null); }
  }
  async function demo(d: (typeof ADRESSES_DEMO)[number]) {
    setOccupe(d.libelle); setErreur(null);
    try { await enregistree(await api.sauverAdresse(null, { libelle: d.libelle, adresse: d.adresse, ...d.position })); }
    catch (e) { setErreur((e as Error).message); } finally { setOccupe(null); }
  }

  return <View style={{ flex: 1, backgroundColor: C.fond }}>
    <View style={[styles.entete, { paddingTop: insets.top + 8 }]}>
      <Pressionnable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Fermer" style={styles.rond}><Ionicons name="close" size={22} color={C.encre} /></Pressionnable>
      <Text style={styles.titre}>Adresse de livraison</Text>
      <View style={{ width: 44 }} />
    </View>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <Action icone="locate" titre="Utiliser ma position actuelle" detail="Le plus rapide et le plus précis" onPress={() => void maPosition()} chargement={occupe === 'position'} />
      <Action icone="map-outline" titre="Choisir sur la carte" detail="Déplacez la carte sous le repère" onPress={() => { definirAdresse(null); router.push('/choisir-adresse'); }} />
      <MessageErreur message={erreur} />
      {adresses?.length ? <Text style={styles.section}>Mes adresses</Text> : null}
      {adresses?.map(a => {
        const actif = adresse?.id === a.id;
        return <View key={a.id} style={[styles.adresse, actif && styles.adresseActive]}>
          <Pressionnable onPress={() => choisir(a)} accessibilityRole="button" accessibilityLabel={`${a.libelle}, ${a.adresse}`} style={styles.adresseCorps}>
            <View style={[styles.adresseIcone, actif && { backgroundColor: C.ambre }]}><Ionicons name={ICONES[a.libelle] ?? 'location'} size={20} color={C.encre} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.adresseLibelle}>{a.libelle}</Text>
              <Text style={styles.adresseTexte} numberOfLines={2}>{a.adresse}</Text>
            </View>
            {actif ? <Ionicons name="checkmark-circle" size={24} color={C.ambreFonce} /> : null}
          </Pressionnable>
          {!actif ? <Pressionnable onPress={() => void supprimer(a)} disabled={!!occupe} accessibilityRole="button" accessibilityLabel={`Supprimer ${a.libelle}`} style={styles.supprimer}>
            {occupe === 'suppr' + a.id ? <ActivityIndicator color={C.doux} /> : <Ionicons name="trash-outline" size={20} color={C.doux} />}
          </Pressionnable> : null}
        </View>;
      })}
      {demonstration ? <>
        <Text style={styles.section}>Démonstration</Text>
        {ADRESSES_DEMO.map(d => <Action key={d.libelle} icone="flask-outline" titre={d.libelle} detail={d.adresse} onPress={() => void demo(d)} chargement={occupe === d.libelle} />)}
      </> : null}
    </ScrollView>
    <FeuilleAdresse point={point} onFermer={() => definirAdresse(null)} onEnregistree={a => void enregistree(a)} />
  </View>;
}

function Action({ icone, titre, detail, onPress, chargement }: { icone: keyof typeof Ionicons.glyphMap; titre: string; detail: string; onPress: () => void; chargement?: boolean }) {
  return <Pressionnable onPress={onPress} disabled={chargement} accessibilityRole="button" accessibilityLabel={titre} style={styles.action}>
    <View style={styles.actionIcone}><Ionicons name={icone} size={20} color={C.ambreFonce} /></View>
    <View style={{ flex: 1 }}><Text style={styles.adresseLibelle}>{titre}</Text><Text style={styles.adresseTexte}>{detail}</Text></View>
    {chargement ? <ActivityIndicator color={C.ambre} /> : <Ionicons name="chevron-forward" size={20} color={C.doux} />}
  </Pressionnable>;
}

const styles = StyleSheet.create({
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  titre: { fontSize: 18, fontWeight: '900', color: C.encre },
  rond: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 13, fontWeight: '800', color: C.doux, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.surface },
  actionIcone: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.ambreClair, alignItems: 'center', justifyContent: 'center' },
  adresse: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, backgroundColor: C.surface, borderWidth: 1.5, borderColor: 'transparent' },
  adresseActive: { borderColor: C.ambre },
  adresseCorps: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  adresseIcone: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.fond, alignItems: 'center', justifyContent: 'center' },
  adresseLibelle: { fontSize: 16, fontWeight: '800', color: C.encre },
  adresseTexte: { fontSize: 13, color: C.doux, marginTop: 2 },
  supprimer: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
