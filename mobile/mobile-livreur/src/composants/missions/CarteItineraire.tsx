import Ionicons from '@expo/vector-icons/Ionicons';
import { resumeOffre, type LotLivreur } from '@fleetpulse/shared';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { CarteBlanche, Etiquette } from '../uiLivreur';

// US-404 : feuille de route claire des collectes et livraisons d'un lot multi-commandes
export function CarteItineraire({ lot }: { lot: LotLivreur }) {
  const estQuartier = lot.source === 'QUARTIER';

  return (
    <CarteBlanche style={[styles.carte, estQuartier && styles.carteQuartier]}>
      <View style={styles.entete}>
        <View style={styles.titreGroupe}>
          <Text style={styles.titre}>Tournée groupée n°{lot.id}</Text>
          <Text style={styles.resume}>
            {resumeOffre({
              nbCommandes: lot.commandes.length,
              distanceKm: lot.distanceKm,
              dureeMinutes: lot.dureeMinutes,
            })}
          </Text>
        </View>
        {estQuartier ? (
          <Etiquette icone="people" texte="Quartier" ton="violet" />
        ) : (
          <Etiquette icone="git-network-outline" texte={`${lot.etapes.length} arrêts`} ton="ambre" />
        )}
      </View>

      <View style={styles.etapes}>
        {lot.etapes.map((e, idx) => {
          const collecte = e.type === 'COLLECTE';
          const dernier = idx === lot.etapes.length - 1;
          return (
            <View key={e.ordre} style={styles.ligne}>
              <View style={styles.trace}>
                <View
                  style={[
                    styles.numero,
                    { backgroundColor: collecte ? C.ambreClair : estQuartier ? C.violetClair : C.vertClair },
                  ]}
                >
                  <Text
                    style={[
                      styles.numeroTexte,
                      { color: collecte ? C.ambreFonce : estQuartier ? C.violet : C.vert },
                    ]}
                  >
                    {e.ordre}
                  </Text>
                </View>
                {!dernier ? <View style={styles.trait} /> : null}
              </View>
              <View style={styles.corps}>
                <View style={styles.ligneType}>
                  <Ionicons
                    name={collecte ? 'storefront-outline' : 'home-outline'}
                    size={13}
                    color={C.doux}
                  />
                  <Text style={styles.type}>{collecte ? 'Collecte' : 'Livraison'} · {e.codeSuivi}</Text>
                </View>
                <Text style={styles.libelle} numberOfLines={2}>
                  {e.libelle}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </CarteBlanche>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: 12,
  },
  carteQuartier: {
    borderColor: '#DDD6FE',
  },
  entete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titreGroupe: {
    flex: 1,
    gap: 2,
  },
  titre: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 17,
    color: C.encre,
    letterSpacing: -0.2,
  },
  resume: {
    fontSize: 13,
    color: C.doux,
  },
  etapes: {
    marginTop: 2,
  },
  ligne: {
    flexDirection: 'row',
    gap: 10,
  },
  trace: {
    alignItems: 'center',
    width: 24,
  },
  numero: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numeroTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 12,
  },
  trait: {
    width: 2,
    flex: 1,
    minHeight: 14,
    backgroundColor: C.ligne,
    marginVertical: 2,
  },
  corps: {
    flex: 1,
    paddingBottom: 10,
    gap: 1,
  },
  ligneType: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  type: {
    fontSize: 12,
    fontWeight: '600',
    color: C.doux,
  },
  libelle: {
    fontFamily: F.fort,
    fontWeight: '700',
    fontSize: 14,
    color: C.encre,
  },
});
