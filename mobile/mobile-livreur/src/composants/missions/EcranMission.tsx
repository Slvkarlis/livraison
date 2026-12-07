import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Chargement,
  EntreeAnimee,
  MessageErreur,
  PanneauNotation,
  Pilule,
  Pressionnable,
  Ville3D,
  api,
  formatHeure,
  formatMontant,
  useEvenementsCommandes,
  type Mission,
} from '@fleetpulse/shared';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../../theme';
import { CarteNavigation } from '../navigation/CarteNavigation';
import { Etiquette, VignetteLieu } from '../uiLivreur';
import { DeclarerEchec } from './DeclarerEchec';
import { BandeauConsigne, GuidageItineraire, useGuidage } from './GuidageItineraire';
import { PanneauCollecte } from './PanneauCollecte';
import { PanneauRemise } from './PanneauRemise';

// US-2B8 / US-2B9 / US-306 : carte et navigation GPS conservees telles quelles + feuille claire structuree dessous
export default function EcranMission() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [mission, setMission] = useState<Mission | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const { height } = useWindowDimensions();
  const { top: haut, bottom: bas } = useSafeAreaInsets();
  const hauteurCarte = Math.round(height * 0.5);
  const guidage = useGuidage(mission);

  const charger = useCallback(async () => {
    try {
      setMission(await api.mission(Number(id)));
      setErreur(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Mission introuvable.');
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );
  useEvenementsCommandes((e) => {
    if (e.commandeId === Number(id)) void charger();
  });

  if (!mission) {
    if (!erreur) return <Chargement />;
    return (
      <View style={[styles.page, { paddingTop: haut + 12, paddingHorizontal: 16, gap: 16 }]}>
        <Pressionnable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Retour aux missions"
          style={styles.rond}
        >
          <Ionicons name="chevron-back" size={22} color="#F4F3EF" />
        </Pressionnable>
        <MessageErreur message={erreur} />
      </View>
    );
  }

  const enRoute = mission.statut === 'RECUPEREE' || mission.statut === 'A_PROXIMITE';
  const livree = mission.statut === 'LIVREE';
  const phase = livree ? 'Livrée' : enRoute ? 'Livraison' : 'Collecte';
  // Partie Maps strictement identique a celle d'avant : vraie carte GPS inclinable + bandeau vert + barre haute
  const navigation = !livree && !!guidage.carte;
  const hauteurNavigation = Math.round(height * 0.58);
  const avance = livree ? 1 : mission.statut === 'A_PROXIMITE' ? 0.85 : enRoute ? 0.55 : 0.15;

  const badgePhase = livree
    ? { texte: 'Course terminée', ton: 'vert' as const, icone: 'checkmark-done' as const }
    : enRoute
      ? {
          texte: guidage.rang
            ? `Livraison ${guidage.rang.numero}/${guidage.rang.total} · arrêt ${guidage.rang.etape}/${guidage.rang.etapes}${mission.statut === 'A_PROXIMITE' ? ' · à moins de 300 m' : ''}`
            : mission.statut === 'A_PROXIMITE' ? 'Étape 2/2 · À moins de 300 m' : 'Étape 2/2 · Livraison client',
          ton: 'vert' as const,
          icone: 'navigate' as const,
        }
      : { texte: guidage.rang ? `Collecte ${guidage.rang.numero}/${guidage.rang.total} · arrêt ${guidage.rang.etape}/${guidage.rang.etapes} de la tournée` : 'Étape 1/2 · Collecte commerce', ton: 'ambre' as const, icone: 'storefront' as const };

  const titreDestination = enRoute ? mission.clientPrenom : mission.nomCommerce;
  const adresseDestination = enRoute
    ? mission.adresseLivraison ?? mission.zoneNom ?? 'Adresse client'
    : mission.adresseCommerce;

  return (
    <View style={styles.page}>
      {/* Partie Maps d'origine conservee intacte */}
      {navigation ? (
        <CarteNavigation
          etat={guidage.carte}
          style={[styles.carte, { top: haut + 60, height: hauteurNavigation - haut - 40 }]}
        />
      ) : (
        <Ville3D ton="nuit" progression={avance} style={[styles.carte, { height: hauteurCarte + 60 }]} />
      )}
      {navigation ? (
        <View style={[styles.consigne, { top: haut + 70 }]} pointerEvents="none">
          <BandeauConsigne guidage={guidage} />
        </View>
      ) : null}
      <View style={[styles.barre, { paddingTop: haut + 8 }]} pointerEvents="box-none">
        <Pressionnable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Retour aux missions"
          style={styles.rond}
        >
          <Ionicons name="chevron-back" size={22} color="#F4F3EF" />
        </Pressionnable>
        <Pilule texte={`${phase} · ${mission.codeSuivi}`} ton="verre" pulse={!livree} />
        <View style={styles.rondVide} />
      </View>

      {/* En navigation, la feuille commence sous la carte : la carte reste 100 % manipulable */}
      <ScrollView
        style={navigation ? [styles.feuilleNavigation, { top: hauteurNavigation }] : StyleSheet.absoluteFill}
        contentContainerStyle={[styles.contenu, { paddingTop: navigation ? 20 : hauteurCarte - 70 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <EntreeAnimee rang={1} style={{ flexGrow: 1 }}>
          <View style={[styles.feuille, { paddingBottom: Math.max(bas, 24) + 28 }]}>
            <View style={styles.encoche}>
              <View style={styles.poignee} />
            </View>

            {/* En-tete clair de l'objectif courant */}
            <View style={styles.enteteDestination}>
              <Etiquette icone={badgePhase.icone} texte={badgePhase.texte} ton={badgePhase.ton} />
              <View style={styles.ligneLieu}>
                <VignetteLieu nom={mission.nomCommerce} type={enRoute ? 'client' : 'commerce'} taille={50} />
                <View style={styles.texteLieu}>
                  <Text style={styles.titreDestination} numberOfLines={2}>
                    {titreDestination}
                  </Text>
                  <Text style={styles.adresseDestination} numberOfLines={2}>
                    {adresseDestination}
                  </Text>
                </View>
              </View>
            </View>

            {/* 3 informations cles de la commande */}
            <View style={styles.grilleFaits}>
              <View style={styles.tuileFait}>
                <Text style={styles.faitLibelle}>Commerce</Text>
                <Text style={styles.faitValeur} numberOfLines={1}>
                  {mission.nomCommerce}
                </Text>
              </View>
              <View style={styles.tuileFait}>
                <Text style={styles.faitLibelle}>Contenu</Text>
                <Text style={styles.faitValeur} numberOfLines={1}>
                  {mission.nbArticles} article{mission.nbArticles > 1 ? 's' : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.tuileFait,
                  mission.montantACollecter > 0 ? styles.tuileFaitAmbre : styles.tuileFaitVerte,
                ]}
              >
                <Text style={styles.faitLibelle}>À encaisser</Text>
                <Text
                  style={[
                    styles.faitValeur,
                    { color: mission.montantACollecter > 0 ? C.ambreFonce : C.vert },
                  ]}
                  numberOfLines={1}
                >
                  {mission.montantACollecter > 0 ? formatMontant(mission.montantACollecter) : 'Payé carte'}
                </Text>
              </View>
            </View>

            {!livree ? <GuidageItineraire mission={mission} guidage={guidage} /> : null}

            {/* Frise compacte des 2 arrets */}
            <View style={styles.friseClaire}>
              <EtapeFrise
                icone="storefront"
                titre={mission.nomCommerce}
                detail={
                  mission.recupereeLe
                    ? `Colis récupéré à ${formatHeure(new Date(mission.recupereeLe))}`
                    : mission.preteLe
                      ? `Prête depuis ${formatHeure(new Date(mission.preteLe))}`
                      : 'Collecte en boutique'
                }
                etat={enRoute || livree ? 'fait' : 'actif'}
                dernier={false}
              />
              <EtapeFrise
                icone="home"
                titre={`${mission.clientPrenom}${mission.zoneNom ? ` · ${mission.zoneNom}` : ''}`}
                detail={
                  mission.livreeLe
                    ? `Livrée à ${formatHeure(new Date(mission.livreeLe))}${mission.montantEncaisse != null ? ` · ${formatMontant(mission.montantEncaisse)} encaissés` : ''}`
                    : mission.adresseLivraison ?? 'L’adresse exacte s’affiche dès la collecte'
                }
                etat={livree ? 'fait' : enRoute ? 'actif' : 'attente'}
                dernier
              />
            </View>

            {/* Zone d'action epuree selon la phase */}
            {mission.statut === 'AFFECTEE' ? (
              <PanneauCollecte missionId={mission.id} onCollectee={setMission} />
            ) : null}

            {enRoute ? (
              <>
                <PanneauRemise mission={mission} onLivree={setMission} />
                <DeclarerEchec missionId={mission.id} onDeclare={() => void charger()} />
              </>
            ) : null}

            {livree ? (
              <View style={styles.blocLivree}>
                <View style={styles.succesBanniere}>
                  <Ionicons name="checkmark-circle" size={24} color={C.vert} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.succesTitre}>Livraison confirmée</Text>
                    <Text style={styles.succesSous}>
                      {mission.livreeLe ? `Clôturée à ${formatHeure(new Date(mission.livreeLe))}` : 'Course terminée'}
                      {mission.montantEncaisse != null ? ` · ${formatMontant(mission.montantEncaisse)} encaissés` : ''}
                    </Text>
                  </View>
                </View>
                <PanneauNotation commandeId={mission.id} />
              </View>
            ) : null}
          </View>
        </EntreeAnimee>
      </ScrollView>
    </View>
  );
}

function EtapeFrise({
  icone,
  titre,
  detail,
  etat,
  dernier,
}: {
  icone: 'storefront' | 'home';
  titre: string;
  detail: string;
  etat: 'fait' | 'actif' | 'attente';
  dernier: boolean;
}) {
  const fondPoint = etat === 'fait' ? C.vert : etat === 'actif' ? C.ambre : C.surfaceDouce;
  const couleurIcone = etat === 'fait' ? '#FFFFFF' : etat === 'actif' ? C.encre : C.doux;

  return (
    <View style={styles.friseLigne}>
      <View style={styles.friseTrace}>
        <View style={[styles.frisePoint, { backgroundColor: fondPoint }]}>
          <Ionicons name={etat === 'fait' ? 'checkmark' : icone} size={13} color={couleurIcone} />
        </View>
        {!dernier ? (
          <View style={[styles.friseTrait, etat === 'fait' && { backgroundColor: C.vert }]} />
        ) : null}
      </View>
      <View style={[styles.friseCorps, !dernier && { paddingBottom: 12 }]}>
        <Text style={[styles.friseTitre, etat === 'attente' && { color: C.doux }]} numberOfLines={1}>
          {titre}
        </Text>
        <Text style={styles.friseDetail} numberOfLines={2}>
          {detail}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#1B1C1F' },
  carte: { position: 'absolute', top: 0, left: 0, right: 0 },
  barre: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: '#1B1C1F',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  rond: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(27,28,31,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rondVide: { width: 44 },
  contenu: { flexGrow: 1 },
  consigne: { position: 'absolute', left: 12, right: 12, zIndex: 3 },
  feuilleNavigation: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  feuille: {
    minHeight: 520,
    backgroundColor: C.fond,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 18,
    paddingTop: 24,
    gap: 12,
    flexGrow: 1,
  },
  encoche: {
    position: 'absolute',
    top: -18,
    alignSelf: 'center',
    width: 150,
    height: 38,
    borderTopLeftRadius: 75,
    borderTopRightRadius: 75,
    backgroundColor: C.fond,
    alignItems: 'center',
    paddingTop: 10,
  },
  poignee: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#DADAD5' },
  enteteDestination: {
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: C.ligne,
  },
  ligneLieu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  texteLieu: {
    flex: 1,
    gap: 2,
  },
  titreDestination: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 22,
    lineHeight: 26,
    color: C.encre,
    letterSpacing: -0.4,
  },
  adresseDestination: {
    fontSize: 14,
    color: C.doux,
    lineHeight: 19,
  },
  grilleFaits: {
    flexDirection: 'row',
    gap: 8,
  },
  tuileFait: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: C.ligne,
    gap: 2,
  },
  tuileFaitAmbre: {
    backgroundColor: C.ambreClair,
    borderColor: '#F6DF9E',
  },
  tuileFaitVerte: {
    backgroundColor: C.vertClair,
    borderColor: '#CBE8D6',
  },
  faitLibelle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.doux,
  },
  faitValeur: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 14,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  friseClaire: {
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: C.ligne,
  },
  friseLigne: {
    flexDirection: 'row',
    gap: 12,
  },
  friseTrace: {
    alignItems: 'center',
    width: 26,
  },
  frisePoint: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friseTrait: {
    width: 2,
    flex: 1,
    minHeight: 18,
    backgroundColor: C.ligne,
    marginVertical: 3,
  },
  friseCorps: {
    flex: 1,
    gap: 2,
  },
  friseTitre: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 14.5,
    color: C.encre,
  },
  friseDetail: {
    fontSize: 13,
    color: C.doux,
    lineHeight: 18,
  },
  blocLivree: {
    gap: 12,
  },
  succesBanniere: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: C.vertClair,
    borderWidth: 1,
    borderColor: '#CBE8D6',
  },
  succesTitre: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 16.5,
    color: C.vert,
  },
  succesSous: {
    fontSize: 13.5,
    color: C.vert,
    marginTop: 1,
  },
});
