import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { couleurIcone } from '@fleetpulse/shared';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CP, FP } from '../../../composants/partenaire/InterfacePartenaire';

type NomIcone = keyof typeof Ionicons.glyphMap;
const onglet = (titre: string, plein: NomIcone, contour: NomIcone, accessibilityLabel?: string) => ({
  title: titre,
  ...(accessibilityLabel ? { tabBarAccessibilityLabel: accessibilityLabel } : {}),
  tabBarIcon: ({ color, size, focused }: { color: Parameters<typeof couleurIcone>[0]; size: number; focused: boolean }) => (
    <View
      style={{
        width: 54,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? CP.ambreClair : 'transparent',
      }}
    >
      <Ionicons name={focused ? plein : contour} size={size - 1} color={couleurIcone(color)} />
    </View>
  ),
});

/**
 * Barre d'onglets flottante claire (alignee sur DESIGN.md / espace client) :
 * Commandes -> Catalogue -> Ventes -> Boutique (Profil).
 */
export default function OngletsPartenaireLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: CP.encre,
        tabBarInactiveTintColor: '#8A8E95',
        tabBarLabelStyle: { fontSize: 11.5, fontFamily: FP.fort, marginTop: 2 },
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: Math.max(insets.bottom, 12),
          height: 70,
          borderRadius: 28,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 0,
          elevation: 12,
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          paddingBottom: 8,
          paddingTop: 8,
          paddingHorizontal: 6,
        },
        sceneStyle: { backgroundColor: CP.fond },
      }}
    >
      <Tabs.Screen name="index" options={onglet('Commandes', 'receipt', 'receipt-outline')} />
      <Tabs.Screen name="catalogue" options={onglet('Catalogue', 'restaurant', 'restaurant-outline')} />
      <Tabs.Screen name="ventes" options={onglet('Ventes', 'stats-chart', 'stats-chart-outline')} />
      <Tabs.Screen name="profil" options={onglet('Boutique', 'storefront', 'storefront-outline', 'Profil du commerce')} />
    </Tabs>
  );
}
