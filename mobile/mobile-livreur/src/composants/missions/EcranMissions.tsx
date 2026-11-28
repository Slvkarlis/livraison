import Ionicons from '@expo/vector-icons/Ionicons';
import {
  EntreeAnimee,
  EtatVide,
  MessageErreur,
  api,
  itineraireUtile,
  offresActives,
  useAuth,
  useEvenementsCommandes,
  useTempsReelConnecte,
  type Disponibilite,
  type LotLivreur,
  type Mission,
  type OffreLot,
} from '@fleetpulse/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../../theme';
import { CarteSuiviGps } from '../suivi/CarteSuiviGps';
import { Segments } from '../uiLivreur';
import { CarteDisponibilite } from './CarteDisponibilite';
import { CarteItineraire } from './CarteItineraire';
import { CarteMission } from './CarteMission';
import { CarteOffre } from './CarteOffre';

const RELECTURE_OFFRES_MS = 10_000;

// US-2B8 : Hub Missions du coursier — en-tete ambre FleetPulse, controle de service clair et onglets En cours / Historique
export default function EcranMissions() {
  const insets = useSafeAreaInsets();
  const { profil } = useAuth();
  const [disponibilite, setDisponibilite] = useState<Disponibilite | null>(null);
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [livrees, setLivrees] = useState<Mission[]>([]);
  const [offres, setOffres] = useState<OffreLot[]>([]);
  const [lots, setLots] = useState<LotLivreur[]>([]);
  const [vue, setVue] = useState<'en_cours' | 'historique'>('en_cours');
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichissement, setRafraichissement] = useState(false);
  const enDirect = useTempsReelConnecte();

  const chargerOffres = useCallback(async () => {
    const [o, l] = await Promise.all([api.offres(), api.lotsEnCours()]);
    setOffres(offresActives(o));
    setLots(l);
  }, []);

  const charger = useCallback(async () => {
    try {
      const [d, m, h] = await Promise.all([api.disponibilite(), api.missions(), api.missionsLivrees()]);
      setDisponibilite(d);
      setMissions(m);
      setLivrees(h);
      await chargerOffres();
      setErreur(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    }
  }, [chargerOffres]);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  useEvenementsCommandes(() => {
    void api.missions().then(setMissions).catch(() => {});
    void api.missionsLivrees().then(setLivrees).catch(() => {});
    void chargerOffres().catch(() => {});
  });

  const disponible = disponibilite?.disponible ?? false;
  useEffect(() => {
    if (!disponible) return undefined;
    const minuterie = setInterval(() => {
      void chargerOffres().catch(() => {});
    }, RELECTURE_OFFRES_MS);
    return () => clearInterval(minuterie);
  }, [disponible, chargerOffres]);

  const apresOffre = useCallback(() => {
    void api.missions().then(setMissions).catch(() => {});
    void chargerOffres().catch(() => {});
  }, [chargerOffres]);

  const lotAffiche = itineraireUtile(lots);

  async function rafraichir() {
    setRafraichissement(true);
    await charger();
    setRafraichissement(false);
  }

  async function apresChangementDisponibilite(maj: Disponibilite) {
    setDisponibilite(maj);
    setMissions(await api.missions());
  }

  const listeAffichee = vue === 'en_cours' ? (missions ?? []) : livrees;
  const nbActives = missions?.length ?? 0;

  return (
    <View style={styles.page}>
      <FlatList
        data={listeAffichee}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={styles.liste}
        refreshControl={<RefreshControl refreshing={rafraichissement} onRefresh={rafraichir} tintColor={C.ambreFonce} />}
        ListHeaderComponent={
          <View style={styles.enteteConteneur}>
            {/* En-tete ambre bord a bord (meme signature visuelle que l'app client) */}
            <View style={[styles.banniereAmbre, { paddingTop: insets.top + 12 }]}>
              <View style={styles.barreMarque}>
                <View style={styles.pastilleRole}>
                  <Ionicons name="bicycle" size={16} color={C.encre} />
                  <Text style={styles.pastilleRoleTexte}>FleetPulse Coursier</Text>
                </View>
                <View style={[styles.pastilleDirect, !enDirect && styles.pastilleHorsLigne]}>
                  <View style={[styles.pointDirect, { backgroundColor: enDirect ? C.vert : C.doux }]} />
                  <Text style={styles.pastilleDirectTexte}>{enDirect ? 'En direct' : 'Reconnexion'}</Text>
                </View>
              </View>

              <Text style={styles.salutation}>
                {profil?.prenom ? `Bonjour ${profil.prenom}` : 'Vos courses du jour'}
              </Text>
              <Text style={styles.resumeBanniere}>
                {missions === null
                  ? 'Synchronisation de votre tournée…'
                  : nbActives > 0
                    ? `${nbActives} course${nbActives > 1 ? 's' : ''} active${nbActives > 1 ? 's' : ''} en cours`
                    : disponible
                      ? 'En attente de la prochaine commande prête'
                      : 'Activez votre service dès que vous êtes prêt'}
              </Text>
            </View>

            <View style={styles.corpsEntete}>
              <MessageErreur message={erreur} />
              {disponibilite ? (
                <CarteDisponibilite disponibilite={disponibilite} onChange={(d) => void apresChangementDisponibilite(d)} />
              ) : null}
              <CarteSuiviGps />

              {offres.map((o) => (
                <CarteOffre key={o.id} offre={o} onTraitee={apresOffre} />
              ))}

              {vue === 'en_cours' && lotAffiche ? <CarteItineraire lot={lotAffiche} /> : null}

              <Segments
                valeur={vue}
                onChange={setVue}
                options={[
                  { cle: 'en_cours', libelle: 'En cours', compteur: missions ? missions.length : undefined },
                  { cle: 'historique', libelle: 'Historique', compteur: livrees.length },
                ]}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          missions === null ? (
            <ActivityIndicator color={C.ambreFonce} style={styles.chargement} />
          ) : vue === 'en_cours' ? (
            <View style={styles.videCadre}>
              <View style={styles.videIcone}>
                <Ionicons name={disponible ? 'compass-outline' : 'bicycle-outline'} size={28} color={C.ambreFonce} />
              </View>
              <EtatVide
                titre={disponible ? 'Aucune course active' : 'Service en pause'}
                texte={
                  disponible
                    ? 'Gardez l’application ouverte : les nouvelles offres s’affichent automatiquement ici.'
                    : 'Touchez « Démarrer mon service » ci-dessus pour recevoir des offres dans vos zones.'
                }
              />
            </View>
          ) : (
            <EtatVide
              titre="Aucune livraison terminée"
              texte="Vos 50 dernières livraisons apparaîtront ici pour consulter le détail ou noter le client."
            />
          )
        }
        ItemSeparatorComponent={() => <View style={styles.separateur} />}
        renderItem={({ item, index }) => (
          <View style={styles.elementListe}>
            <EntreeAnimee rang={Math.min(index, 6)}>
              <CarteMission mission={item} />
            </EntreeAnimee>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.fond,
  },
  liste: {
    paddingBottom: 120,
    flexGrow: 1,
  },
  enteteConteneur: {
    marginBottom: 14,
  },
  banniereAmbre: {
    backgroundColor: C.ambre,
    paddingHorizontal: 18,
    paddingBottom: 26,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 8,
  },
  barreMarque: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pastilleRole: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.cremePastille,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pastilleRoleTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13,
    color: C.encre,
  },
  pastilleDirect: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.surface,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pastilleHorsLigne: {
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  pointDirect: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pastilleDirectTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 12,
    color: C.encre,
  },
  salutation: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.6,
    color: C.encre,
  },
  resumeBanniere: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#3D2B05',
  },
  corpsEntete: {
    paddingHorizontal: 16,
    marginTop: -12,
    gap: 12,
  },
  chargement: {
    marginTop: 40,
  },
  videCadre: {
    marginHorizontal: 16,
    marginTop: 4,
    backgroundColor: C.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.ligne,
    paddingTop: 22,
    alignItems: 'center',
  },
  videIcone: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.ambreClair,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -22,
  },
  separateur: {
    height: 10,
  },
  elementListe: {
    paddingHorizontal: 16,
  },
});
