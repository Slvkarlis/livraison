import { Stack } from 'expo-router';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AlerteNouvelleCommande } from '../../composants/partenaire/AlerteNouvelleCommande';
import { CP } from '../../composants/partenaire/InterfacePartenaire';
import { PreferencesPartenaireProvider } from '../../composants/partenaire/PreferencesPartenaire';

export default function PartenaireLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PreferencesPartenaireProvider>
        <View style={{ flex: 1, backgroundColor: CP.fond }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: CP.fond },
            }}
          >
            <Stack.Screen name="(onglets)" />
            <Stack.Screen name="commande/[id]" />
            <Stack.Screen name="etiquette/[id]" />
          </Stack>
          <AlerteNouvelleCommande />
        </View>
      </PreferencesPartenaireProvider>
    </GestureHandlerRootView>
  );
}
