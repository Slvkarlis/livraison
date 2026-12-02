import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressionnable, useConfiguration, type Mission } from '@fleetpulse/shared';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { useSuiviPosition } from './SuiviPosition';

function heureCourte(date: Date): string {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function livraisonASimuler(missions: Mission[]): Mission | undefined {
  return missions.find(
    (m) =>
      (m.statut === 'RECUPEREE' || m.statut === 'A_PROXIMITE') &&
      m.latitudeCommerce != null &&
      m.longitudeCommerce != null &&
      m.latitudeLivraison != null &&
      m.longitudeLivraison != null,
  );
}

// US-301 : bandeau compact d'etat GPS pendant les livraisons (sans encombrer l'ecran de boutons)
export function CarteSuiviGps() {
  const { demonstration } = useConfiguration();
  const { actif, missions, dernierEnvoi, erreur, simulation, arrierePlan, simuler, arreterSimulation } = useSuiviPosition();
  if (!actif) return null;
  const aSimuler = demonstration ? livraisonASimuler(missions) : undefined;

  return (
    <View style={[styles.bandeau, erreur ? styles.bandeauErreur : null]}>
      <View style={[styles.pastilleIcone, { backgroundColor: erreur ? C.erreurFond : C.vertClair }]}>
        <Ionicons name={erreur ? 'warning-outline' : 'navigate'} size={15} color={erreur ? C.erreur : C.vert} />
      </View>
      <View style={styles.corps}>
        <Text style={[styles.titre, erreur ? { color: C.erreur } : null]} numberOfLines={1}>
          {erreur
            ? `GPS interrompu · ${erreur}`
            : `${dernierEnvoi ? `GPS actif · transmis à ${heureCourte(dernierEnvoi)}` : 'GPS actif · suivi client en direct'}${
                demonstration ? '' : arrierePlan ? ' · continue en arrière-plan' : ' · gardez l’application ouverte'}`}
        </Text>
      </View>
      {aSimuler && !simulation ? (
        <Pressionnable
          accessibilityRole="button"
          accessibilityLabel={`Simuler le trajet vers ${aSimuler.clientPrenom}`}
          onPress={() =>
            simuler(
              { latitude: aSimuler.latitudeCommerce!, longitude: aSimuler.longitudeCommerce! },
              { latitude: aSimuler.latitudeLivraison!, longitude: aSimuler.longitudeLivraison! },
            )
          }
          style={styles.puceAction}
        >
          <Ionicons name="play" size={12} color={C.ambreFonce} />
          <Text style={styles.puceTexte}>Simuler</Text>
        </Pressionnable>
      ) : null}
      {simulation ? (
        <Pressionnable
          accessibilityRole="button"
          accessibilityLabel="Arrêter la simulation GPS"
          onPress={arreterSimulation}
          style={[styles.puceAction, { backgroundColor: C.erreurFond }]}
        >
          <Ionicons name="stop" size={12} color={C.erreur} />
          <Text style={[styles.puceTexte, { color: C.erreur }]}>Stop</Text>
        </Pressionnable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.ligne,
  },
  bandeauErreur: {
    borderColor: C.erreur,
    backgroundColor: '#FFF9F8',
  },
  pastilleIcone: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corps: {
    flex: 1,
  },
  titre: {
    fontSize: 13,
    fontWeight: '600',
    color: C.encre,
  },
  puceAction: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: C.ambreClair,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  puceTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 12,
    color: C.ambreFonce,
  },
});
