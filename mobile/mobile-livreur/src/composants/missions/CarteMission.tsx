import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressionnable, formatHeure, formatMontant, type Mission } from '@fleetpulse/shared';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { Etiquette, VignetteLieu } from '../uiLivreur';

function infoEtape(m: Mission): {
  etiquette: string;
  ton: 'ambre' | 'vert' | 'neutre';
  icone: 'storefront-outline' | 'navigate-outline' | 'checkmark-circle-outline';
  cible: string;
  adresse: string;
  horodatage: string;
} {
  if (m.statut === 'LIVREE') {
    return {
      etiquette: 'Livrée',
      ton: 'neutre',
      icone: 'checkmark-circle-outline',
      cible: m.nomCommerce,
      adresse: `${m.clientPrenom}${m.zoneNom ? ` · ${m.zoneNom}` : ''}`,
      horodatage: m.livreeLe ? `Remise à ${formatHeure(new Date(m.livreeLe))}` : '',
    };
  }
  if (m.statut === 'RECUPEREE' || m.statut === 'A_PROXIMITE') {
    return {
      etiquette: m.statut === 'A_PROXIMITE' ? 'À proximité' : 'Livraison client',
      ton: 'vert',
      icone: 'navigate-outline',
      cible: m.clientPrenom,
      adresse: m.adresseLivraison ?? m.zoneNom ?? m.nomCommerce,
      horodatage: `Depuis ${m.nomCommerce}`,
    };
  }
  return {
    etiquette: 'Collecte commerce',
    ton: 'ambre',
    icone: 'storefront-outline',
    cible: m.nomCommerce,
    adresse: m.adresseCommerce,
    horodatage: m.preteLe ? `Prête à ${formatHeure(new Date(m.preteLe))}` : `Client : ${m.clientPrenom}`,
  };
}

/** Carte de mission claire et lisible d'un coup d'oeil : etape, destination, articles et encaissement. */
export function CarteMission({ mission }: { mission: Mission }) {
  const info = infoEtape(mission);
  const enLivraison = mission.statut === 'RECUPEREE' || mission.statut === 'A_PROXIMITE';
  const livree = mission.statut === 'LIVREE';
  const montant = livree ? (mission.montantEncaisse ?? mission.montantACollecter) : mission.montantACollecter;

  return (
    <Pressionnable
      accessibilityRole="button"
      accessibilityLabel={`Mission ${mission.codeSuivi}, ${info.etiquette}, ${info.cible}`}
      onPress={() => router.push(`/mission/${mission.id}`)}
      style={[styles.carte, enLivraison && styles.carteEnLivraison]}
    >
      <View style={styles.haut}>
        <Etiquette icone={info.icone} texte={info.etiquette} ton={info.ton} />
        <Text style={styles.code}>{mission.codeSuivi}</Text>
      </View>

      <View style={styles.principal}>
        <VignetteLieu nom={mission.nomCommerce} type={enLivraison ? 'client' : 'commerce'} taille={48} />
        <View style={styles.corps}>
          <Text style={styles.cible} numberOfLines={1}>
            {info.cible}
          </Text>
          <Text style={styles.adresse} numberOfLines={1}>
            {info.adresse}
          </Text>
          <Text style={styles.details} numberOfLines={1}>
            {mission.nbArticles} article{mission.nbArticles > 1 ? 's' : ''}
            {info.horodatage ? ` · ${info.horodatage}` : ''}
          </Text>
        </View>
        <View style={styles.droite}>
          {montant > 0 ? (
            <>
              <Text style={styles.montant}>{formatMontant(montant)}</Text>
              <Text style={styles.modePaiement}>{livree ? 'Encaissé' : 'Espèces'}</Text>
            </>
          ) : (
            <Etiquette texte="Carte" ton="vert" />
          )}
          {livree ? (
            <View style={styles.noterLien}>
              <Ionicons name="star-outline" size={13} color={C.ambreFonce} />
              <Text style={styles.noterTexte}>Avis</Text>
            </View>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.doux} />
      </View>
    </Pressionnable>
  );
}

const styles = StyleSheet.create({
  carte: {
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 15,
    gap: 12,
    borderWidth: 1,
    borderColor: C.ligne,
    shadowColor: '#15171A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  carteEnLivraison: {
    borderColor: '#CBE8D6',
    borderWidth: 1.5,
  },
  haut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  code: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.doux,
    fontVariant: ['tabular-nums'],
  },
  principal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  corps: {
    flex: 1,
    gap: 2,
  },
  cible: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 17,
    color: C.encre,
    letterSpacing: -0.2,
  },
  adresse: {
    fontSize: 14,
    color: C.encre,
    opacity: 0.82,
  },
  details: {
    fontSize: 12.5,
    color: C.doux,
  },
  droite: {
    alignItems: 'flex-end',
    gap: 3,
  },
  montant: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 15.5,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  modePaiement: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.ambreFonce,
  },
  noterLien: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  noterTexte: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.ambreFonce,
  },
});
