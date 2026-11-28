import type { Position } from '@fleetpulse/shared';
import * as Location from 'expo-location';

const DELAI_MAX_MS = 15000;

export class LocalisationRefusee extends Error {}

/** Position actuelle du telephone (demande l'autorisation si besoin). */
export async function positionActuelle(): Promise<Position> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocalisationRefusee('Localisation refusée. Vous pouvez placer votre adresse sur la carte.');
  const { coords } = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    new Promise<never>((_, rejeter) => setTimeout(() => rejeter(new Error('Position introuvable : vérifiez que la localisation est activée.')), DELAI_MAX_MS)),
  ]);
  return { latitude: coords.latitude, longitude: coords.longitude };
}

/** Adresse lisible d'un point ; sans geocodage disponible (navigateur), un libelle neutre que le client pourra completer. */
export async function adresseDe(point: Position): Promise<string> {
  try {
    const [a] = await Location.reverseGeocodeAsync(point);
    if (a) {
      if (a.formattedAddress) return a.formattedAddress;
      const rue = [a.streetNumber, a.street].filter(Boolean).join(' ') || a.name;
      const texte = [rue, a.district, a.city].filter(Boolean).join(', ');
      if (texte) return texte;
    }
  } catch { /* geocodage indisponible : libelle par defaut */ }
  return `Ma position (${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)})`;
}

/** Mode demonstration : adresses fictives dans les zones de demo (le navigateur du PC est souvent hors zone). */
export const ADRESSES_DEMO: { libelle: string; adresse: string; position: Position }[] = [
  { libelle: 'Centre-ville', adresse: 'Avenue Habib Bourguiba, Tunis (démo)', position: { latitude: 36.8008, longitude: 10.1815 } },
  { libelle: 'Bab Bhar', adresse: 'Place de la Victoire, Tunis (démo)', position: { latitude: 36.7995, longitude: 10.1795 } },
];
