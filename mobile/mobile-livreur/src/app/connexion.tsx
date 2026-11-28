import Ionicons from '@expo/vector-icons/Ionicons';
import { Champ, EntreeAnimee, MessageErreur, Pressionnable, useConnexion } from '@fleetpulse/shared';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BoutonAction, CarteBlanche } from '../composants/uiLivreur';
import { C, F } from '../theme';

// US-01 : ecran de connexion coursier — en-tete ambre chaleureux, carte formulaire epuree et une seule action principale
export default function Connexion() {
  const insets = useSafeAreaInsets();
  const { email, setEmail, motDePasse, setMotDePasse, erreur, envoi, seConnecter } = useConnexion();

  return (
    <View style={styles.page}>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
          <View style={[styles.banniereAmbre, { paddingTop: insets.top + 20 }]}>
            <View style={styles.pastilleMarque}>
              <View style={styles.logoRond}>
                <Ionicons name="bicycle" size={16} color={C.ambre} />
              </View>
              <Text style={styles.marqueTexte}>FleetPulse · Espace Coursier</Text>
            </View>

            <Text style={styles.titre}>Prêt pour{'\n'}la route ?</Text>
            <Text style={styles.sousTitre}>
              Recevez vos offres en direct, suivez vos itinéraires et gérez votre caisse en toute simplicité.
            </Text>
          </View>

          <EntreeAnimee rang={0} style={styles.corps}>
            <CarteBlanche style={styles.carteFormulaire}>
              <Text style={styles.titreCarte}>Connexion</Text>
              <MessageErreur message={erreur} />

              <Champ
                libelle="Email ou téléphone"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="prenom.nom@fleetpulse.tn"
              />

              <View>
                <Champ
                  libelle="Mot de passe"
                  value={motDePasse}
                  onChangeText={setMotDePasse}
                  secureTextEntry
                  autoComplete="password"
                  onSubmitEditing={seConnecter}
                  placeholder="Votre mot de passe"
                />
                <Pressionnable
                  accessibilityRole="button"
                  onPress={() => router.push('/mot-de-passe-oublie')}
                  style={styles.lienOubli}
                >
                  <Text style={styles.lienOubliTexte}>Mot de passe oublié ?</Text>
                </Pressionnable>
              </View>

              <BoutonAction
                titre="Se connecter"
                icone="arrow-forward"
                ton="engagement"
                chargement={envoi}
                onPress={seConnecter}
              />
            </CarteBlanche>

            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel="Devenir coursier FleetPulse"
              onPress={() => router.push('/candidature')}
              style={styles.carteCandidature}
            >
              <View style={styles.iconeCandidature}>
                <Ionicons name="sparkles-outline" size={20} color={C.ambreFonce} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.candidatureTitre}>Pas encore coursier ?</Text>
                <Text style={styles.candidatureSous}>Déposez votre candidature en 2 minutes</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={C.encre} />
            </Pressionnable>
          </EntreeAnimee>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.fond,
  },
  contenu: {
    flexGrow: 1,
    paddingBottom: 36,
  },
  banniereAmbre: {
    backgroundColor: C.ambre,
    paddingHorizontal: 22,
    paddingBottom: 36,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 10,
  },
  pastilleMarque: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    backgroundColor: C.cremePastille,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 999,
    marginBottom: 4,
  },
  logoRond: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.encre,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marqueTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13,
    color: C.encre,
  },
  titre: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.8,
    color: C.encre,
  },
  sousTitre: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: '#3D2B05',
  },
  corps: {
    paddingHorizontal: 16,
    marginTop: -18,
    gap: 14,
  },
  carteFormulaire: {
    padding: 20,
    gap: 6,
  },
  titreCarte: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 21,
    color: C.encre,
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  lienOubli: {
    alignSelf: 'flex-end',
    marginTop: -8,
    marginBottom: 10,
    paddingVertical: 4,
  },
  lienOubliTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13.5,
    color: C.ambreFonce,
  },
  carteCandidature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: C.ligne,
  },
  iconeCandidature: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: C.ambreClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  candidatureTitre: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 15,
    color: C.encre,
  },
  candidatureSous: {
    fontSize: 13,
    color: C.doux,
  },
});
