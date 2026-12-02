import { SUIVI_GPS, api } from '@fleetpulse/shared';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

/**
 * US-301 (cahier des charges) : position transmise pendant la mission même quand l'application est en arrière-plan
 * (téléphone en poche, écran éteint, autre application ouverte).
 *
 * Fonctionnement : tâche système enregistrée au chargement du module (TaskManager.defineTask, au niveau module comme
 * l'exige Expo), démarrée par startLocationUpdatesAsync. Sur Android, un service de premier plan affiche une
 * notification permanente « Livraison en cours » (obligatoire pour la localisation en arrière-plan).
 *
 * Limite : Expo Go ne permet pas les tâches en arrière-plan (TaskManager absent sur Android, pas d'exécution en
 * arrière-plan sur iOS). demarrer() renvoie alors false et SuiviPosition garde le suivi au premier plan
 * (watchPositionAsync). Avec un build de développement (npx expo run:android ou EAS), le suivi continue en poche.
 */
export const TACHE_POSITION = 'fleetpulse-position-arriere-plan';

type Ecouteur = (position: { latitude: number; longitude: number }, precision: number | null, reponse: Awaited<ReturnType<typeof api.envoyerPosition>> | null) => void;
const ecouteurs = new Set<Ecouteur>();

/** L'écran (s'il est ouvert) est prévenu de chaque envoi fait par la tâche. */
export function ecouterArrierePlan(f: Ecouteur): () => void {
  ecouteurs.add(f);
  return () => { ecouteurs.delete(f); };
}

if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(TACHE_POSITION)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TACHE_POSITION, async ({ data, error }) => {
    if (error || !data?.locations?.length) return;
    // Plusieurs points peuvent arriver groupés : seul le plus récent est utile au suivi client
    const { coords } = data.locations[data.locations.length - 1];
    const position = { latitude: coords.latitude, longitude: coords.longitude };
    let reponse: Awaited<ReturnType<typeof api.envoyerPosition>> | null = null;
    try {
      reponse = await api.envoyerPosition(position, coords.accuracy);
    } catch {
      // Réseau absent : le point suivant partira ; une position n'a de valeur qu'au moment où elle est prise
    }
    ecouteurs.forEach((f) => f(position, coords.accuracy ?? null, reponse));
  });
}

/** Démarre le suivi en arrière-plan ; false si impossible (Expo Go, web, permission refusée). */
export async function demarrerArrierePlan(): Promise<boolean> {
  try {
    if (Platform.OS === 'web' || !(await TaskManager.isAvailableAsync())) return false;
    const avant = await Location.requestForegroundPermissionsAsync();
    if (avant.status !== 'granted') return false;
    const fond = await Location.requestBackgroundPermissionsAsync();
    if (fond.status !== 'granted') return false;
    if (await Location.hasStartedLocationUpdatesAsync(TACHE_POSITION)) return true;
    await Location.startLocationUpdatesAsync(TACHE_POSITION, {
      accuracy: Location.Accuracy.High,
      timeInterval: SUIVI_GPS.intervalleMs,
      distanceInterval: SUIVI_GPS.distanceMetres,
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.AutomotiveNavigation,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Livraison en cours',
        notificationBody: 'FleetPulse transmet votre position au client pendant la mission.',
        notificationColor: '#F2B233',
      },
    });
    return true;
  } catch {
    return false;
  }
}

/** Arrête le suivi (fin des missions, déconnexion) : batterie et vie privée. */
export async function arreterArrierePlan(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TACHE_POSITION)) await Location.stopLocationUpdatesAsync(TACHE_POSITION);
  } catch {
    // Tâche déjà arrêtée ou indisponible
  }
}
