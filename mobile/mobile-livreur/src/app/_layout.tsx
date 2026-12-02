import { Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { AuthProvider, Chargement, ConfigurationProvider, EcranServeurInjoignable, peutRole, TempsReelProvider, ThemeProvider, useAuth } from '@fleetpulse/shared';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type React from 'react';
import { View } from 'react-native';
import { RejeuHorsLigne } from '../composants/horsLigne';
import { SuiviPositionProvider } from '../composants/suivi/SuiviPosition';
import { C, F, theme } from '../theme';

function Navigation() {
  const { profil, chargement, serveurInjoignable, reessayer, logout } = useAuth();
  if (chargement) return <Chargement />;
  if (serveurInjoignable) {
    return <EcranServeurInjoignable message={serveurInjoignable} onReessayer={reessayer} onDeconnexion={logout} />;
  }
  const connecte = profil !== null;
  const actif = peutRole(profil, 'LIVREUR');

  return (
    // Temps reel (US-2B8) : les nouvelles missions arrivent sans actualiser
    <TempsReelProvider key={profil?.id ?? 'anonyme'} actif={actif}>
      {/* US-301 : position transmise pendant les missions, quel que soit l'ecran ouvert */}
      <SuiviPositionAvecCompte actif={actif}>
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle: { backgroundColor: C.fond },
            headerTintColor: C.encre,
            headerTitleStyle: { color: C.encre, fontFamily: F.fort, fontWeight: '800' },
            headerBackButtonDisplayMode: 'minimal',
            headerShadowVisible: false,
            contentStyle: { backgroundColor: C.fond },
          }}
        >
          <Stack.Protected guard={!connecte}>
            <Stack.Screen name="mot-de-passe-oublie" options={{ title: 'Mot de passe oublié', headerShown: true }} />
            <Stack.Screen name="candidature" options={{ title: 'Devenir coursier', headerShown: true }} />
            <Stack.Screen name="connexion" />
          </Stack.Protected>
          <Stack.Protected guard={connecte && !actif}>
            <Stack.Screen name="dossier" options={{ title: 'Suivi du dossier', headerShown: true }} />
          </Stack.Protected>
          <Stack.Protected guard={actif}>
            <Stack.Screen name="(onglets)" />
            <Stack.Screen name="mission/[id]" options={{ title: 'Mission', headerShown: false }} />
          </Stack.Protected>
        </Stack>
        {/* Scans et remises faits sans reseau : rejoues au retour de la connexion */}
        {actif ? <RejeuHorsLigne /> : null}
      </SuiviPositionAvecCompte>
    </TempsReelProvider>
  );
}

/** Le suivi n'existe que pour un coursier actif (pas d'appel API avant la connexion). */
function SuiviPositionAvecCompte({ actif, children }: { actif: boolean; children: React.ReactNode }) {
  return actif ? <SuiviPositionProvider>{children}</SuiviPositionProvider> : <>{children}</>;
}

export default function RootLayout() {
  const [polices, erreurPolices] = useFonts({ Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  if (!polices && !erreurPolices) return <View style={{ flex: 1, backgroundColor: C.ambre }} />;
  return (
    <ThemeProvider theme={theme}>
      <AuthProvider role="LIVREUR">
        <StatusBar style="dark" />
        <ConfigurationProvider><Navigation /></ConfigurationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
