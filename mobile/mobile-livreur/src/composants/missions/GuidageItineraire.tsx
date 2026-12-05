import Ionicons from '@expo/vector-icons/Ionicons';
import {
  api,
  Bouton,
  Pressionnable,
  calculerItineraire,
  doitRecalculer,
  memesArrets,
  progression,
  useConfiguration,
  type Coord,
  type ItineraireRoutier,
  type LotLivreur,
  type Mission,
  type StatutLivraison,
} from '@fleetpulse/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { C } from '../../theme';
import type { ArretNavigation, EtatNavigation } from '../navigation/carteNavigationPage';
import { POSITIONS_DEMO } from '../position';
import { useSuiviPosition } from '../suivi/SuiviPosition';

/** Navigation guidee dans l'application de cartes du telephone (recalcul automatique en cas d'ecart). */
export function lienNavigation(cible: Coord): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${cible[1]},${cible[0]}&travelmode=driving&dir_action=navigate`;
}

/**
 * Guidage routier de la mission, comme un GPS : des l'acceptation, itineraire vers le commerce ;
 * colis a bord, itineraire vers le client. Si le livreur s'ecarte du trace, un nouveau trajet est calcule
 * depuis sa position. Le responsable voit le meme itineraire sur sa carte de suivi.
 */
const APRES_COLLECTE: StatutLivraison[] = ['RECUPEREE', 'EN_COURS', 'A_PROXIMITE', 'ARRIVEE', 'LIVREE'];

/**
 * Arrets d'une tournee groupee dans l'ordre optimal calcule par le serveur (collectes et livraisons entremelees,
 * plusieurs commerces possibles), numerotes 1..n. L'adresse d'un client n'est connue qu'apres la collecte de son colis.
 */
export function arretsTournee(lot: LotLivreur, mission: Mission, missions: Mission[]): ArretNavigation[] {
  const enRoute = mission.statut === 'RECUPEREE' || mission.statut === 'A_PROXIMITE';
  const statut = (id: number) => (id === mission.id ? mission.statut : missions.find((m) => m.id === id)?.statut);
  const rangs = { COLLECTE: 0, LIVRAISON: 0 };
  return lot.etapes
    .map((e) => ({ e, rangType: ++rangs[e.type] }))
    .filter(({ e }) => e.latitude != null && e.longitude != null)
    .map(({ e, rangType }) => {
      const s = statut(e.commandeId);
      const collecte = e.type === 'COLLECTE';
      // Collecte faite des que le colis est a bord ; livraison faite quand la commande a quitte les missions en cours
      const fait = collecte ? s == null || APRES_COLLECTE.includes(s) : e.commandeId !== mission.id && (s == null || s === 'LIVREE');
      const actuel = e.commandeId === mission.id && (collecte ? !enRoute : enRoute);
      return {
        position: [e.longitude!, e.latitude!] as Coord,
        type: collecte ? ('commerce' as const) : ('client' as const),
        numero: e.ordre,
        rangType,
        nom: e.libelle.split(' — ')[0],
        etat: actuel ? ('actuel' as const) : fait ? ('fait' as const) : ('avenir' as const),
      };
    });
}

/**
 * Pour la carte : les collectes consecutives au meme commerce (lot de quartier) forment un seul repere « 1–3 ».
 * Le repere est vise si l'une d'elles l'est, fait quand toutes le sont.
 */
export function fusionnerArrets(arrets: ArretNavigation[]): ArretNavigation[] {
  const res: ArretNavigation[] = [];
  for (const a of arrets) {
    const p = res[res.length - 1];
    if (p && p.type === 'commerce' && a.type === 'commerce' && p.position[0] === a.position[0] && p.position[1] === a.position[1]) {
      const debut = p.etiquette?.split('–')[0] ?? String(p.numero);
      res[res.length - 1] = { ...p, etiquette: `${debut}–${a.numero}`,
        etat: p.etat === 'actuel' || a.etat === 'actuel' ? 'actuel' : p.etat === 'fait' && a.etat === 'fait' ? 'fait' : 'avenir' };
    } else res.push(a);
  }
  return res;
}

/** Tournee groupee (plusieurs commandes) contenant la mission, sinon null. */
function useTournee(mission: Mission | null): LotLivreur | null {
  const [lot, setLot] = useState<LotLivreur | null>(null);
  const id = mission?.id, statut = mission?.statut;
  useEffect(() => {
    if (id == null) return;
    let actif = true;
    api.lotsEnCours()
      .then((lots) => { if (actif) setLot(lots.find((l) => l.commandes.length > 1 && l.commandes.includes(id)) ?? null); })
      .catch(() => {});
    return () => { actif = false; };
  }, [id, statut]);
  return lot;
}

export function useGuidage(mission: Mission | null) {
  const { position, missions } = useSuiviPosition();
  const lot = useTournee(mission);
  const enRoute = mission?.statut === 'RECUPEREE' || mission?.statut === 'A_PROXIMITE';
  const lng = enRoute ? mission?.longitudeLivraison : mission?.longitudeCommerce;
  const lat = enRoute ? mission?.latitudeLivraison : mission?.latitudeCommerce;
  const cible = useMemo<Coord | null>(() => (lng != null && lat != null ? [lng, lat] : null), [lng, lat]);
  const ici = useMemo<Coord | null>(() => (position ? [position.longitude, position.latitude] : null), [position]);

  const [itineraire, setItineraire] = useState<ItineraireRoutier>();
  const [recalculs, setRecalculs] = useState(0);
  const enCours = useRef(false);

  useEffect(() => {
    if (!ici || !cible || enCours.current || !doitRecalculer(itineraire, ici, [cible])) return;
    enCours.current = true;
    const nouvelObjectif = !memesArrets(itineraire, [cible]);
    void calculerItineraire(ici, [cible])
      .then((it) => {
        setItineraire(it);
        setRecalculs((n) => (nouvelObjectif ? 0 : n + 1));
      })
      .finally(() => {
        enCours.current = false;
      });
  }, [ici, cible, itineraire]);

  const arrets = useMemo(() => (lot && mission ? arretsTournee(lot, mission, missions) : undefined), [lot, mission, missions]);
  // Rang de l'arret vise dans la tournee (« Collecte 2/3 · arrêt 2/6 ») et point de depart logique du trajet simule :
  // l'arret precedent dans l'ordre optimal calcule par le serveur.
  const indice = arrets?.findIndex((a) => a.etat === 'actuel') ?? -1;
  const actuel = indice >= 0 ? arrets![indice] : null;
  const rang = actuel && lot
    ? { numero: actuel.rangType, total: lot.commandes.length, etape: actuel.numero ?? indice + 1, etapes: lot.etapes.length, type: actuel.type }
    : null;
  const depart: Coord | null = indice > 0 ? arrets![indice - 1].position : null;

  const avancee = useMemo(
    () => (itineraire && ici && memesArrets(itineraire, cible ? [cible] : []) ? progression(itineraire, ici) : null),
    [itineraire, ici, cible],
  );
  const carte = useMemo<EtatNavigation | null>(
    () =>
      cible
        ? {
            position: ici,
            cible,
            typeCible: enRoute ? 'client' : 'commerce',
            restant: avancee?.restant ?? [],
            complet: avancee ? itineraire!.points : [],
            arrets: arrets ? fusionnerArrets(arrets) : undefined,
          }
        : null,
    [cible, ici, enRoute, avancee, itineraire, arrets],
  );
  const destination = enRoute ? `le client (${mission?.clientPrenom ?? ''})` : mission?.nomCommerce ?? 'le commerce';
  return { cible, ici, itineraire, avancee, recalculs, enRoute, destination, carte, rang, depart };
}

export type Guidage = ReturnType<typeof useGuidage>;

/** Bandeau de consigne affiche en haut de la carte, comme un GPS (identique a la version d'origine). */
export function BandeauConsigne({ guidage }: { guidage: Guidage }) {
  const { avancee, ici } = guidage;
  const texte = !ici
    ? 'En attente de votre position GPS…'
    : !avancee
      ? 'Calcul de l’itinéraire…'
      : avancee.horsItineraire
        ? 'Vous avez quitté l’itinéraire : nouveau trajet en cours…'
        : avancee.prochaine?.instruction ?? `Continuez vers ${guidage.destination}`;
  const icone = avancee?.horsItineraire
    ? 'refresh'
    : /gauche/.test(texte)
      ? 'arrow-undo'
      : /droite/.test(texte)
        ? 'arrow-redo'
        : /arrivé/.test(texte)
          ? 'flag'
          : 'arrow-up';
  return (
    <View style={[styles.bandeau, avancee?.horsItineraire && styles.bandeauAlerte]}>
      <Ionicons name={icone} size={26} color="#FFFFFF" />
      <View style={{ flex: 1 }}>
        {avancee?.prochaine && !avancee.horsItineraire ? (
          <Text style={styles.bandeauDistance}>{formaterMetres(avancee.prochaine.distanceM)}</Text>
        ) : null}
        <Text style={styles.bandeauTexte} numberOfLines={2}>
          {texte}
        </Text>
      </View>
    </View>
  );
}

function formaterMetres(m: number): string {
  return m >= 1000
    ? `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
    : `${Math.round(m / 10) * 10} m`;
}

/** Resume du trajet sous la carte : conserve tel quel avec temps, distance, Google Maps et simulation. */
export function GuidageItineraire({ mission, guidage }: { mission: Mission; guidage: Guidage }) {
  const { demonstration } = useConfiguration();
  const { position, simulation, simuler } = useSuiviPosition();
  const { cible, ici, itineraire, avancee, recalculs, enRoute, destination, depart: departTournee } = guidage;
  if (!cible) return null;

  return (
    <View style={styles.carte}>
      <View style={styles.entete}>
        <Ionicons name={enRoute ? 'home' : 'storefront'} size={16} color={C.ambre} />
        <Text style={styles.titre} numberOfLines={1}>
          Itinéraire vers {destination}
        </Text>
      </View>

      {!ici ? (
        <Text style={styles.discret}>En attente de votre position GPS pour calculer l’itinéraire…</Text>
      ) : !itineraire || !avancee ? (
        <Text style={styles.discret}>Calcul de l’itinéraire…</Text>
      ) : (
        <>
          <View style={styles.mesures}>
            <Text style={styles.grand}>
              {avancee.resteMin}
              <Text style={styles.unite}> min</Text>
            </Text>
            <Text style={styles.grand}>
              {avancee.resteKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}
              <Text style={styles.unite}> km</Text>
            </Text>
          </View>
          <Text style={styles.discret}>
            {itineraire.source === 'osrm'
              ? 'Itinéraire par les rues, recalculé si vous vous en écartez'
              : 'Service d’itinéraire injoignable : direction indicative'}
            {recalculs ? ` · ${recalculs} recalcul(s)` : ''}.
          </Text>
        </>
      )}

      <Pressionnable
        onPress={() => void Linking.openURL(lienNavigation(cible))}
        accessibilityRole="link"
        accessibilityLabel={`Ouvrir la navigation vers ${destination} dans Google Maps`}
        style={styles.naviguer}
      >
        <Ionicons name="navigate" size={16} color={C.encre} />
        <Text style={styles.naviguerTexte}>Ouvrir dans Google Maps</Text>
      </Pressionnable>
      {demonstration && !simulation ? (
        <Bouton
          titre={enRoute ? 'Simuler le trajet vers le client' : 'Simuler le trajet vers le commerce'}
          variante="secondaire"
          onPress={() => {
            // En tournee, le trajet part du client precedent ; sinon du commerce (colis a bord) ou de la position.
            const depart = departTournee
              ? { latitude: departTournee[1], longitude: departTournee[0] }
              : enRoute && mission.latitudeCommerce != null && mission.longitudeCommerce != null
                ? { latitude: mission.latitudeCommerce, longitude: mission.longitudeCommerce }
                : position ?? POSITIONS_DEMO[0].position;
            simuler(depart, { latitude: cible[1], longitude: cible[0] });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { backgroundColor: '#1B1C1F', borderRadius: 24, padding: 18, marginTop: 6, gap: 10 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titre: { flex: 1, fontSize: 15, fontWeight: '800', color: '#F4F3EF' },
  mesures: { flexDirection: 'row', gap: 24 },
  grand: { fontSize: 28, fontWeight: '800', color: '#F4F3EF', letterSpacing: -0.5 },
  unite: { fontSize: 14, fontWeight: '600', color: '#9A9EA6' },
  discret: { fontSize: 12.5, color: '#9A9EA6' },
  naviguer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: C.ambre,
  },
  naviguerTexte: { fontSize: 15, fontWeight: '800', color: C.encre },
  bandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#0B6B4F',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  bandeauAlerte: { backgroundColor: '#B3261E' },
  bandeauDistance: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  bandeauTexte: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
