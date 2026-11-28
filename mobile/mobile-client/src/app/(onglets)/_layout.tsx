import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { couleurIcone } from '@fleetpulse/shared';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../../composants/client/ui';

type NomIcone = keyof typeof Ionicons.glyphMap;
const onglet = (titre: string, plein: NomIcone, contour: NomIcone) => ({
  title: titre,
  tabBarIcon: ({ color, size, focused }: { color: Parameters<typeof couleurIcone>[0]; size: number; focused: boolean }) => <View style={{ width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? C.ambreClair : 'transparent' }}>
    <Ionicons name={focused ? plein : contour} size={size} color={couleurIcone(color)} />
  </View>,
});

/**
 * Barre d'onglets flottante claire : Accueil (commerces), Commandes (suivi), Profil.
 * Elle se pose au-dessus de l'indicateur d'accueil iOS / de la barre de navigation Android (insets.bottom),
 * et l'onglet actif est marque par une pastille derriere l'icone seulement.
 */
export default function OngletsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.encre,
        tabBarInactiveTintColor: '#8A8E95',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '800', marginTop: 2 },
        tabBarStyle: { position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12), height: 70, borderRadius: 28, backgroundColor: '#FFFFFF', borderTopWidth: 0,
          elevation: 12, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, paddingBottom: 8, paddingTop: 8, paddingHorizontal: 8 },
        sceneStyle: { backgroundColor: C.fond },
      }}
    >
      <Tabs.Screen name="index" options={onglet('Accueil', 'home', 'home-outline')} />
      <Tabs.Screen name="commandes" options={onglet('Commandes', 'receipt', 'receipt-outline')} />
      <Tabs.Screen name="profil" options={onglet('Profil', 'person', 'person-outline')} />
    </Tabs>
  );
}
