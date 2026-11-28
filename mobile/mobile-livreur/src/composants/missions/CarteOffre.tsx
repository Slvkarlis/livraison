import Ionicons from '@expo/vector-icons/Ionicons';
import {
  MessageErreur,
  api,
  formatMontant,
  secondesRestantes,
  type OffreLot,
} from '@fleetpulse/shared';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { BoutonAction, Etiquette } from '../uiLivreur';

// US-405 : carte d'offre urgente facon Glovo Courier (resume financier, arrets visuels, 1 action verte dominante)
export function CarteOffre({ offre, onTraitee }: { offre: OffreLot; onTraitee: () => void }) {
  const [restant, setRestant] = useState(() => secondesRestantes(offre.expireLe));
  const [envoi, setEnvoi] = useState<'accepter' | 'refuser' | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const estQuartier = offre.source === 'QUARTIER';
  const urgent = restant <= 10;

  useEffect(() => {
    const minuterie = setInterval(() => setRestant(secondesRestantes(offre.expireLe)), 1000);
    return () => clearInterval(minuterie);
  }, [offre.expireLe]);

  useEffect(() => {
    if (restant === 0) onTraitee();
  }, [restant, onTraitee]);

  async function repondre(action: 'accepter' | 'refuser') {
    setEnvoi(action);
    setErreur(null);
    try {
      if (action === 'accepter') await api.accepterOffre(offre.id);
      else await api.refuserOffre(offre.id, null);
      onTraitee();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Réponse impossible.');
      setEnvoi(null);
    }
  }

  return (
    <View
      style={[styles.carte, estQuartier ? styles.carteQuartier : null]}
      accessibilityLabel={`Nouvelle offre : ${offre.nbCommandes} commande(s), ${offre.distanceKm} km`}
    >
      <View style={styles.entete}>
        <View style={styles.badges}>
          <Etiquette
            icone="flash"
            texte={offre.nbCommandes > 1 ? `Lot · ${offre.nbCommandes} courses` : 'Nouvelle course'}
            ton={estQuartier ? 'violet' : 'ambre'}
          />
          {estQuartier ? <Etiquette icone="people" texte="Quartier" ton="violet" /> : null}
          {offre.horsZone ? <Etiquette icone="swap-horizontal" texte="Renfort zone voisine" ton="erreur" /> : null}
        </View>
        <View style={[styles.compteur, urgent && styles.compteurUrgent]}>
          <Ionicons name="time-outline" size={14} color={urgent ? C.erreur : C.encre} />
          <Text style={[styles.compteurTexte, urgent && { color: C.erreur }]}>{restant} s</Text>
        </View>
      </View>

      <View style={styles.metriques}>
        <View style={styles.metriquePrincipale}>
          <Text style={styles.metriqueLibelle}>
            {offre.montantACollecter > 0 ? 'Espèces à encaisser' : 'Paiement client'}
          </Text>
          <Text style={styles.metriqueMontant}>
            {offre.montantACollecter > 0 ? formatMontant(offre.montantACollecter) : 'Payé par carte'}
          </Text>
        </View>
        <View style={styles.metriquePills}>
          <View style={styles.miniStat}>
            <Text style={styles.miniStatValeur}>{offre.distanceKm.toFixed(1).replace('.', ',')} km</Text>
            <Text style={styles.miniStatLibelle}>Trajet</Text>
          </View>
          <View style={styles.miniStat}>
            <Text style={styles.miniStatValeur}>{offre.dureeMinutes} min</Text>
            <Text style={styles.miniStatLibelle}>Estimé</Text>
          </View>
        </View>
      </View>

      <View style={styles.frise}>
        {offre.etapes.map((e, idx) => {
          const collecte = e.type === 'COLLECTE';
          const dernier = idx === offre.etapes.length - 1;
          return (
            <View key={e.ordre} style={styles.etapeLigne}>
              <View style={styles.colonneTrace}>
                <View style={[styles.pointEtape, { backgroundColor: collecte ? C.ambre : C.vert }]}>
                  <Ionicons name={collecte ? 'storefront' : 'home'} size={11} color={collecte ? C.encre : '#FFFFFF'} />
                </View>
                {!dernier ? <View style={styles.traitEtape} /> : null}
              </View>
              <View style={styles.corpsEtape}>
                <Text style={styles.typeEtape}>
                  {collecte ? 'Collecte' : 'Livraison'}
                  {e.minutesDepuisDepart ? ` · +${e.minutesDepuisDepart} min` : ''}
                </Text>
                <Text style={styles.nomEtape} numberOfLines={1}>
                  {e.libelle}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <MessageErreur message={erreur} />

      <View style={styles.actions}>
        <BoutonAction
          titre="Ignorer"
          ton="secondaire"
          chargement={envoi === 'refuser'}
          desactive={envoi !== null || restant === 0}
          onPress={() => void repondre('refuser')}
          style={styles.boutonIgnorer}
        />
        <BoutonAction
          titre="Accepter la course"
          icone="checkmark-circle"
          ton="engagement"
          chargement={envoi === 'accepter'}
          desactive={envoi !== null || restant === 0}
          onPress={() => void repondre('accepter')}
          style={styles.boutonAccepter}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: {
    backgroundColor: C.surface,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 2,
    borderColor: C.ambre,
    shadowColor: '#7A5200',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  carteQuartier: {
    borderColor: C.violet,
    shadowColor: C.violet,
  },
  entete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  badges: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  compteur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: C.ambreClair,
  },
  compteurUrgent: {
    backgroundColor: C.erreurFond,
  },
  compteurTexte: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 14,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  metriques: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.fond,
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  metriquePrincipale: {
    flex: 1,
    gap: 2,
  },
  metriqueLibelle: {
    fontSize: 12.5,
    color: C.doux,
  },
  metriqueMontant: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 20,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  metriquePills: {
    flexDirection: 'row',
    gap: 10,
  },
  miniStat: {
    alignItems: 'flex-end',
  },
  miniStatValeur: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 15,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  miniStatLibelle: {
    fontSize: 11.5,
    color: C.doux,
  },
  frise: {
    paddingHorizontal: 4,
  },
  etapeLigne: {
    flexDirection: 'row',
    gap: 12,
  },
  colonneTrace: {
    alignItems: 'center',
    width: 24,
  },
  pointEtape: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  traitEtape: {
    width: 2,
    flex: 1,
    minHeight: 16,
    backgroundColor: C.ligne,
    marginVertical: 3,
  },
  corpsEtape: {
    flex: 1,
    paddingBottom: 10,
  },
  typeEtape: {
    fontSize: 12,
    fontWeight: '700',
    color: C.doux,
  },
  nomEtape: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 14.5,
    color: C.encre,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  boutonIgnorer: {
    flex: 1,
  },
  boutonAccepter: {
    flex: 1.8,
  },
});
