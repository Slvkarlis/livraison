import { AuthProvider, ConfigurationProvider, peutRole, Chargement, EcranServeurInjoignable, TempsReelProvider, ThemeProvider, useAuth } from '@fleetpulse/shared';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { useFonts, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../theme';
import { MarcheSession } from '../marche-session';
import { useEffect } from 'react';
import { definirAdresse } from '../brouillon';
import { NotificationsClient } from '../composants/notifications/NotificationsClient';

function Navigation() {
  const { profil, chargement, serveurInjoignable, reessayer, logout } = useAuth();
  useEffect(() => { definirAdresse(null); }, [profil?.id]);
  if (chargement) return <Chargement />;
  if (serveurInjoignable) {
    return <EcranServeurInjoignable message={serveurInjoignable} onReessayer={reessayer} onDeconnexion={logout} />;
  }
  const connecte = profil !== null;
  const actif = peutRole(profil, 'CLIENT');
  const partenaire = peutRole(profil, 'PARTENAIRE');

  return (
    // Temps reel (Sprint 2 bis) : une connexion par session, pour le client et le partenaire actifs
    <TempsReelProvider key={profil?.id ?? 'anonyme'} actif={actif || partenaire}>
    <MarcheSession key={profil?.id ?? 'anonyme'}><Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTintColor: theme.accent,
        headerTitleStyle: { color: theme.texte, fontWeight: '700' },
        headerStyle: { backgroundColor: theme.fond },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: theme.fond },
      }}
    >
      <Stack.Protected guard={!connecte}>
        <Stack.Screen name="mot-de-passe-oublie" options={{ title: 'Mot de passe oublié', headerShown: true }} />
        <Stack.Screen name="candidature" options={{ title: 'Candidature', headerShown: true }} />
        <Stack.Screen name="connexion" options={{ headerShown: false }} />
        <Stack.Screen
          name="inscription"
          options={{
            title: 'Inscription',
            headerStyle: { backgroundColor: theme.fond },
            contentStyle: { backgroundColor: theme.fond },
          }}
        />
      </Stack.Protected>
      <Stack.Protected guard={connecte && !actif && !partenaire}>
        <Stack.Screen name="dossier" options={{ title: 'Suivi du dossier', headerShown: true }} />
      </Stack.Protected>
      <Stack.Protected guard={partenaire}>
        <Stack.Screen name="partenaire" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={actif}>
        <Stack.Screen name="(onglets)" options={{ headerShown: false }} />
        <Stack.Screen name="nouvelle-commande" options={{ headerShown: false }} />
        <Stack.Screen name="commerce/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="panier" options={{ headerShown: false }} />
        <Stack.Screen name="adresses" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen
          name="choisir-adresse"
          options={{ title: 'Adresse de livraison', headerStyle: { backgroundColor: theme.fond } }}
        />
        <Stack.Screen name="commande/[id]" options={{ title: '', headerTransparent: true }} />
        <Stack.Screen name="commande/remise/[id]" options={{ title: 'Remise du colis' }} />
      </Stack.Protected>
    </Stack></MarcheSession>
    {/* US-304 : bandeau et push des changements de statut */}
    <NotificationsClient actif={actif} />
    </TempsReelProvider>
  );
}

export default function RootLayout() {
  // Police des titres (Nunito) ; le texte courant reste en police systeme. Sans reseau, on demarre quand meme.
  const [polices, erreurPolices] = useFonts({ Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  if (!polices && !erreurPolices) return <View style={{ flex: 1, backgroundColor: '#F2B233' }} />;
  return (
    <ThemeProvider theme={theme}>
      <AuthProvider role="CLIENT">
        <StatusBar style="dark" />
        <ConfigurationProvider><Navigation /></ConfigurationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
