import Ionicons from '@expo/vector-icons/Ionicons';
import { EntreeAnimee, MessageErreur, useAuth } from '@fleetpulse/shared';
import { useState, type ComponentProps } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';
import { BoutonAction, CarteBlanche, Etiquette } from './uiLivreur';

type NomIcone = ComponentProps<typeof Ionicons>['name'];

// Onglet Profil (US-03) : identite coursier, vehicule affecte et coordonnees dans la palette FleetPulse
export default function ProfilLivreur() {
  const insets = useSafeAreaInsets();
  const { profil, rafraichir, logout } = useAuth();
  const [rafraichissement, setRafraichissement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  if (!profil) return null;

  const { vehicule } = profil;
  const initiales = `${profil.prenom[0] ?? ''}${profil.nom[0] ?? ''}`.toUpperCase();

  async function actualiser() {
    setRafraichissement(true);
    try {
      await rafraichir();
      setErreur(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Actualisation impossible.');
    } finally {
      setRafraichissement(false);
    }
  }

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={styles.contenu}
        refreshControl={
          <RefreshControl refreshing={rafraichissement} onRefresh={actualiser} tintColor={C.ambreFonce} />
        }
      >
        <View style={[styles.banniereAmbre, { paddingTop: insets.top + 16 }]}>
          <View style={styles.identite}>
            <View style={styles.avatar}>
              <Text style={styles.initiales}>{initiales}</Text>
            </View>
            <View style={styles.identiteCorps}>
              <Text style={styles.nom}>
                {profil.prenom} {profil.nom}
              </Text>
              <View style={styles.badges}>
                <Etiquette
                  icone={vehicule ? 'checkmark-circle' : 'time-outline'}
                  texte={vehicule ? 'Coursier équipé' : 'Véhicule en attente'}
                  ton={vehicule ? 'vert' : 'encre'}
                />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.corps}>
          <MessageErreur message={erreur} />

          <EntreeAnimee rang={0}>
            <CarteBlanche style={styles.carteSection}>
              <View style={styles.enteteCarte}>
                <Text style={styles.titreSection}>Mon véhicule</Text>
                {vehicule && !vehicule.actif ? <Etiquette texte="Inactif" ton="erreur" /> : null}
              </View>

              {vehicule ? (
                <>
                  <View style={styles.ligneVehicule}>
                    <View style={styles.plaque}>
                      <Text style={styles.plaqueTexte}>{vehicule.immatriculation}</Text>
                    </View>
                    <View style={styles.typeBloc}>
                      <Ionicons
                        name={vehicule.type?.toLowerCase().includes('moto') ? 'bicycle' : 'car-sport-outline'}
                        size={20}
                        color={C.ambreFonce}
                      />
                      <Text style={styles.typeTexte}>{vehicule.type || 'Véhicule standard'}</Text>
                    </View>
                  </View>

                  <View style={styles.mesures}>
                    <Mesure
                      icone="cube-outline"
                      valeur={vehicule.capaciteKg != null ? `${vehicule.capaciteKg}` : '—'}
                      unite="kg"
                      libelle="Capacité utile"
                    />
                    <Mesure
                      icone="speedometer-outline"
                      valeur={`${vehicule.consommationLitres100Km}`}
                      unite="L/100"
                      libelle="Consommation"
                    />
                  </View>
                </>
              ) : (
                <View style={styles.videVehicule}>
                  <View style={styles.videIcone}>
                    <Ionicons name="bicycle-outline" size={26} color={C.ambreFonce} />
                  </View>
                  <Text style={styles.videTitre}>Aucun véhicule attribué</Text>
                  <Text style={styles.videTexte}>
                    Votre responsable vous affectera un véhicule avant votre première tournée. Tirez vers le bas pour actualiser.
                  </Text>
                </View>
              )}
            </CarteBlanche>
          </EntreeAnimee>

          <EntreeAnimee rang={1}>
            <CarteBlanche style={styles.carteSection}>
              <Text style={styles.titreSection}>Mes coordonnées</Text>
              <LigneContact icone="mail-outline" libelle="Email" valeur={profil.email} />
              <View style={styles.separateur} />
              <LigneContact icone="call-outline" libelle="Téléphone" valeur={profil.telephone || 'Non renseigné'} />
            </CarteBlanche>
          </EntreeAnimee>

          <BoutonAction
            titre="Se déconnecter"
            icone="log-out-outline"
            ton="dangerDoux"
            onPress={logout}
            style={styles.deconnexion}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function Mesure({
  icone,
  valeur,
  unite,
  libelle,
}: {
  icone: NomIcone;
  valeur: string;
  unite: string;
  libelle: string;
}) {
  return (
    <View style={styles.mesureTuile}>
      <Ionicons name={icone} size={18} color={C.ambreFonce} />
      <Text style={styles.mesureValeur}>
        {valeur} <Text style={styles.mesureUnite}>{unite}</Text>
      </Text>
      <Text style={styles.mesureLibelle}>{libelle}</Text>
    </View>
  );
}

function LigneContact({ icone, libelle, valeur }: { icone: NomIcone; libelle: string; valeur: string }) {
  return (
    <View style={styles.contactLigne}>
      <View style={styles.contactIcone}>
        <Ionicons name={icone} size={18} color={C.encre} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.contactLibelle}>{libelle}</Text>
        <Text style={styles.contactValeur}>{valeur}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.fond,
  },
  contenu: {
    paddingBottom: 120,
  },
  banniereAmbre: {
    backgroundColor: C.ambre,
    paddingHorizontal: 18,
    paddingBottom: 30,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  identite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: C.encre,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initiales: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 22,
    color: C.ambre,
  },
  identiteCorps: {
    flex: 1,
    gap: 6,
  },
  nom: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 24,
    color: C.encre,
    letterSpacing: -0.5,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  corps: {
    paddingHorizontal: 16,
    marginTop: -14,
    gap: 12,
  },
  carteSection: {
    gap: 14,
  },
  enteteCarte: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titreSection: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 18,
    color: C.encre,
    letterSpacing: -0.2,
  },
  ligneVehicule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  plaque: {
    backgroundColor: C.encre,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 2,
    borderColor: C.ambre,
  },
  plaqueTexte: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: 1.8,
    fontVariant: ['tabular-nums'],
  },
  typeBloc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: C.ambreClair,
  },
  typeTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13.5,
    color: C.encre,
    textTransform: 'capitalize',
  },
  mesures: {
    flexDirection: 'row',
    gap: 10,
  },
  mesureTuile: {
    flex: 1,
    backgroundColor: C.fond,
    borderRadius: 16,
    padding: 12,
    gap: 3,
  },
  mesureValeur: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 20,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  mesureUnite: {
    fontSize: 13,
    fontWeight: '700',
    color: C.doux,
  },
  mesureLibelle: {
    fontSize: 12,
    color: C.doux,
  },
  videVehicule: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  videIcone: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.ambreClair,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  videTitre: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 16,
    color: C.encre,
  },
  videTexte: {
    fontSize: 13.5,
    color: C.doux,
    textAlign: 'center',
    lineHeight: 20,
  },
  contactLigne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  contactIcone: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: C.fond,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactLibelle: {
    fontSize: 12,
    color: C.doux,
  },
  contactValeur: {
    fontFamily: F.fort,
    fontWeight: '700',
    fontSize: 15,
    color: C.encre,
  },
  separateur: {
    height: 1,
    backgroundColor: C.ligne,
  },
  deconnexion: {
    marginTop: 4,
  },
});
