import Ionicons from '@expo/vector-icons/Ionicons';
import { EntreeAnimee, MessageErreur, Pressionnable, api, formatHeure, useMouvementReduit } from '@fleetpulse/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { VignetteCommerce } from '../../client/ui';
import { genererQrSvg } from '../../qrSvg';
import { AnimationEtat } from '../AnimationEtat';
import {
  ActionPrincipale,
  CP,
  ErreurPartenaire,
  FP,
  POLICE_MONO,
  SquelettePartenaire,
  useRessourcePartenaire,
} from '../InterfacePartenaire';
import { etiquetteHtml } from './etiquetteHtml';
import { imprimerEtiquette } from './imprimerEtiquette';

const TAILLE_QR = 196;
const TAILLE_QR_ZOOM = 256;

export default function EcranEtiquette() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [erreur, setErreur] = useState<string | null>(null);
  const [impression, setImpression] = useState(false);
  const [dialogueOuvert, setDialogueOuvert] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);
  const verrou = useRef(false);

  const lire = useCallback(async () => {
    const etiquette = await api.etiquetteColis(Number(id));
    return { etiquette, qrSvg: await genererQrSvg(etiquette.contenuQr) };
  }, [id]);
  const r = useRessourcePartenaire(lire);
  const etiquette = r.donnees?.etiquette;
  const qrSvg = r.donnees?.qrSvg;

  const retour = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/partenaire');
  };

  async function imprimer() {
    if (!etiquette || !qrSvg || verrou.current) return;
    verrou.current = true;
    setImpression(true);
    setErreur(null);
    try {
      await imprimerEtiquette(etiquetteHtml(etiquette, qrSvg));
      setDialogueOuvert(true);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Impression impossible.');
    } finally {
      verrou.current = false;
      setImpression(false);
    }
  }

  const chiffres = etiquette?.codeCollecte ? etiquette.codeCollecte.split('') : [];

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.defilement, { paddingBottom: Math.max(insets.bottom, 24) + 28 }]}>
        {/* En-tête ambre FleetPulse inspiré de l'accueil Client */}
        <View style={[styles.enteteAmbre, { paddingTop: insets.top + 10 }]}>
          <View style={styles.barreHaut}>
            <Pressionnable accessibilityRole="button" accessibilityLabel="Retour" onPress={retour} style={styles.boutonRond}>
              <Ionicons name="chevron-back" size={22} color={CP.encre} />
            </Pressionnable>

            <View style={styles.pastilleSecurite}>
              <View style={styles.pointVert} />
              <Text style={styles.pastilleSecuriteTexte}>Collecte certifiée</Text>
            </View>

            {etiquette && qrSvg ? (
              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel="Agrandir le QR pour scan direct"
                onPress={() => setPleinEcran(true)}
                style={styles.boutonRond}
              >
                <Ionicons name="scan-outline" size={20} color={CP.encre} />
              </Pressionnable>
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>

          <View style={styles.enteteTextes}>
            <Text accessibilityRole="header" style={styles.titreHero}>Pass colis</Text>
            <Text style={styles.sousHero}>
              Imprimez l’étiquette pour le sac scellé ou présentez ce pass directement au livreur.
            </Text>
          </View>
        </View>

        <View style={styles.corps}>
          <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />

          {!etiquette || !qrSvg ? (
            r.chargement ? <SquelettePartenaire /> : null
          ) : (
            <EntreeAnimee rang={0} style={{ gap: 16 }}>
              {/* Pass Colis inspiré du billet de suivi & QR Remise Client */}
              <View style={styles.passCarte}>
                {/* Bandeau supérieur : Identité commerce + Référence */}
                <View style={styles.passEntete}>
                  <VignetteCommerce
                    commerce={{ nomCommerce: etiquette.nomCommerce ?? 'FleetPulse', categorie: 'Restaurant' }}
                    taille={46}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nomCommerce} numberOfLines={1}>
                      {etiquette.nomCommerce ?? 'Votre commerce'}
                    </Text>
                    <Text style={styles.horodatage}>
                      {etiquette.preteLe ? `Prête à ${formatHeure(new Date(etiquette.preteLe))}` : 'Prête pour collecte'}
                    </Text>
                  </View>
                  <View style={styles.refPilule}>
                    <Text style={styles.refTexte}>{etiquette.codeSuivi}</Text>
                  </View>
                </View>

                {/* Frise de trajet Commerce -> Client avec compteur d'articles au centre */}
                <View style={styles.trajetCarte}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trajetLabel}>ORIGINE</Text>
                    <Text style={styles.trajetValeur} numberOfLines={1}>Comptoir</Text>
                  </View>

                  <View style={styles.trajetCentre}>
                    <View style={styles.trajetTrait} />
                    <View style={styles.colisPilule}>
                      <Ionicons name="bag-handle" size={13} color={CP.ambreFonce} />
                      <Text style={styles.colisPiluleTexte}>
                        {etiquette.nbArticles} art.
                      </Text>
                    </View>
                    <View style={styles.trajetTrait} />
                  </View>

                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={styles.trajetLabel}>CLIENT</Text>
                    <Text style={styles.trajetValeur} numberOfLines={1}>{etiquette.clientPrenom}</Text>
                    {etiquette.zoneNom ? <Text style={styles.trajetZone} numberOfLines={1}>{etiquette.zoneNom}</Text> : null}
                  </View>
                </View>

                {/* Scène QR avec halo ambre respirant + viseurs d'angle (signature EcranQrRemise client) */}
                <Pressionnable
                  accessibilityRole="button"
                  accessibilityLabel={`QR de collecte de la commande ${etiquette.codeSuivi}. Touchez pour agrandir`}
                  onPress={() => setPleinEcran(true)}
                  style={styles.qrScene}
                >
                  <HaloAmbre />
                  <View style={styles.qrCadre}>
                    <SvgXml xml={qrSvg} width={TAILLE_QR} height={TAILLE_QR} />
                    <View style={[styles.coin, styles.hg]} />
                    <View style={[styles.coin, styles.hd]} />
                    <View style={[styles.coin, styles.bg]} />
                    <View style={[styles.coin, styles.bd]} />
                  </View>
                </Pressionnable>

                <View style={styles.indiceScan}>
                  <Ionicons name="expand-outline" size={14} color={CP.doux} />
                  <Text style={styles.indiceScanTexte}>Touchez le QR pour le mode scan plein écran</Text>
                </View>

                {/* Ligne de découpe perforée type ticket */}
                <View style={styles.decoupe}>
                  <View style={[styles.encoche, { left: -32 }]} />
                  <View style={styles.pointilles} />
                  <View style={styles.iconeCiseaux}>
                    <Ionicons name="shield-checkmark" size={14} color={CP.ambreFonce} />
                  </View>
                  <View style={styles.pointilles} />
                  <View style={[styles.encoche, { right: -32 }]} />
                </View>

                {/* Talon inférieur : Code à 6 chiffres en tuiles individuelles haute lisibilité */}
                <View style={styles.talonCode}>
                  <Text style={styles.codeTitre}>CODE DE COLLECTE LIVREUR</Text>
                  <View
                    style={styles.tuilesLigne}
                    accessibilityLabel={`Code de collecte ${etiquette.codeCollecte.split('').join(' ')}`}
                  >
                    {chiffres.map((ch, idx) => (
                      <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {idx === 3 ? <View style={styles.pointMilieu} /> : null}
                        <View style={styles.tuileChiffre}>
                          <Text style={styles.chiffreTexte}>{ch}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                  <Text style={styles.codeAide}>À saisir par le livreur si le QR ne peut pas être scanné</Text>
                </View>
              </View>

              <MessageErreur message={erreur} />

              {dialogueOuvert ? (
                <View style={styles.confirmation}>
                  <AnimationEtat etat="impression" />
                  <Text accessibilityLiveRegion="polite" style={styles.confirmationTexte}>
                    Dialogue d’impression ouvert. Vérifiez votre imprimante ou l’enregistrement PDF.
                  </Text>
                </View>
              ) : null}

              <ActionPrincipale
                titre="Imprimer l’étiquette"
                icone="print-outline"
                chargement={impression}
                onPress={() => void imprimer()}
              />

              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel="Mode scan comptoir sans impression"
                onPress={() => setPleinEcran(true)}
                style={styles.boutonSecondaire}
              >
                <Ionicons name="qr-code-outline" size={18} color={CP.encre} />
                <Text style={styles.boutonSecondaireTexte}>Présenter au comptoir sans imprimer</Text>
              </Pressionnable>
            </EntreeAnimee>
          )}
        </View>
      </ScrollView>

      {/* Mode Scan Comptoir Plein Contraste (inspiré du fond nuit #1B1C1F de EcranQrRemise client) */}
      {etiquette && qrSvg ? (
        <Modal visible={pleinEcran} transparent animationType="fade" onRequestClose={() => setPleinEcran(false)}>
          <View style={styles.modalNuit}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fermer le mode plein écran"
              onPress={() => setPleinEcran(false)}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.modalContenu, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 24) }]}>
              <View style={styles.modalBarre}>
                <View style={styles.pastilleNuit}>
                  <View style={styles.pointAmbre} />
                  <Text style={styles.pastilleNuitTexte}>Scan comptoir · {etiquette.codeSuivi}</Text>
                </View>
                <Pressionnable
                  accessibilityRole="button"
                  accessibilityLabel="Fermer"
                  onPress={() => setPleinEcran(false)}
                  style={styles.boutonFermerNuit}
                >
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </Pressionnable>
              </View>

              <View style={{ alignItems: 'center', gap: 6 }}>
                <Text style={styles.modalClient}>{etiquette.clientPrenom}</Text>
                <Text style={styles.modalMeta}>
                  {etiquette.nbArticles} article{etiquette.nbArticles > 1 ? 's' : ''}{etiquette.zoneNom ? ` · ${etiquette.zoneNom}` : ''}
                </Text>
              </View>

              <View style={styles.qrSceneZoom}>
                <HaloAmbre intense />
                <View style={styles.qrCadreZoom}>
                  <SvgXml xml={qrSvg} width={TAILLE_QR_ZOOM} height={TAILLE_QR_ZOOM} />
                  <View style={[styles.coin, styles.hg]} />
                  <View style={[styles.coin, styles.hd]} />
                  <View style={[styles.coin, styles.bg]} />
                  <View style={[styles.coin, styles.bd]} />
                </View>
              </View>

              <View style={styles.codeNuitBloc}>
                <Text style={styles.codeNuitLabel}>CODE DE SECOURS</Text>
                <Text style={styles.codeNuitValeur}>{etiquette.codeCollecte}</Text>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

/** Halo ambre doux hérité de l'écran QR Client, désactivé si la réduction du mouvement est active. */
function HaloAmbre({ intense = false }: { intense?: boolean }) {
  const reduit = useMouvementReduit();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduit) return;
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    boucle.start();
    return () => boucle.stop();
  }, [reduit, v]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        intense ? styles.haloZoom : styles.halo,
        reduit
          ? { opacity: 0.3 }
          : {
              opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.22, intense ? 0.58 : 0.45] }),
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.04] }) }],
            },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: CP.fond },
  defilement: { flexGrow: 1 },
  enteteAmbre: {
    backgroundColor: CP.ambre,
    paddingHorizontal: 16,
    paddingBottom: 46,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 14,
  },
  barreHaut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  boutonRond: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: CP.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7A5200',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  pastilleSecurite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: CP.creme,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pointVert: { width: 8, height: 8, borderRadius: 4, backgroundColor: CP.vert },
  pastilleSecuriteTexte: { fontFamily: FP.fort, fontSize: 13, color: CP.encre },
  enteteTextes: { paddingHorizontal: 4, gap: 4 },
  titreHero: { fontFamily: FP.titre, fontSize: 28, color: CP.encre, letterSpacing: -0.6 },
  sousHero: { fontSize: 14, lineHeight: 20, color: CP.encre, opacity: 0.82 },
  corps: { paddingHorizontal: 16, marginTop: -28, gap: 16 },
  passCarte: {
    backgroundColor: CP.surface,
    borderRadius: 28,
    padding: 20,
    gap: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  passEntete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nomCommerce: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, letterSpacing: -0.3 },
  horodatage: { fontSize: 12.5, color: CP.vert, fontWeight: '700', marginTop: 1 },
  refPilule: { backgroundColor: CP.encre, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  refTexte: { fontFamily: POLICE_MONO, fontSize: 12.5, fontWeight: '800', color: CP.ambre },
  trajetCarte: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CP.fond,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 8,
  },
  trajetLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7, color: CP.doux },
  trajetValeur: { fontFamily: FP.titre, fontSize: 15.5, color: CP.encre, marginTop: 2 },
  trajetZone: { fontSize: 12, color: CP.ambreFonce, fontWeight: '700', marginTop: 1 },
  trajetCentre: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  trajetTrait: { width: 14, height: 2, backgroundColor: CP.ligne, borderRadius: 1 },
  colisPilule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: CP.ambreClair,
    borderWidth: 1,
    borderColor: CP.ambre,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  colisPiluleTexte: { fontFamily: FP.fort, fontSize: 12, color: CP.ambreFonce },
  qrScene: { alignSelf: 'center', width: 248, height: 248, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  halo: { position: 'absolute', width: 246, height: 246, borderRadius: 44, backgroundColor: 'rgba(242,178,51,0.34)' },
  qrCadre: {
    width: 232,
    height: 232,
    padding: 16,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CP.ligne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coin: { position: 'absolute', width: 28, height: 28, borderColor: CP.ambre },
  hg: { top: 8, left: 8, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
  hd: { top: 8, right: 8, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
  bg: { bottom: 8, left: 8, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
  bd: { bottom: 8, right: 8, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
  indiceScan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: -4 },
  indiceScanTexte: { fontSize: 12, color: CP.doux, fontWeight: '600' },
  decoupe: { width: '100%', flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  encoche: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: CP.fond },
  pointilles: { flex: 1, borderBottomWidth: 1.5, borderColor: CP.ligne, borderStyle: 'dashed' },
  iconeCiseaux: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: CP.ambreClair,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  talonCode: { alignItems: 'center', gap: 10 },
  codeTitre: { fontSize: 11, fontWeight: '800', letterSpacing: 0.9, color: CP.doux },
  tuilesLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pointMilieu: { width: 6, height: 6, borderRadius: 3, backgroundColor: CP.ambre, marginHorizontal: 2 },
  tuileChiffre: {
    width: 40,
    height: 48,
    borderRadius: 13,
    backgroundColor: CP.encre,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chiffreTexte: { fontFamily: POLICE_MONO, fontSize: 22, fontWeight: '900', color: CP.ambre, fontVariant: ['tabular-nums'] },
  codeAide: { fontSize: 12, color: CP.doux, textAlign: 'center' },
  confirmation: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: CP.vertClair, padding: 14, borderRadius: 18 },
  confirmationTexte: { flex: 1, fontSize: 13.5, color: CP.vert, fontWeight: '600' },
  boutonSecondaire: {
    minHeight: 50,
    borderRadius: 26,
    backgroundColor: CP.surface,
    borderWidth: 1,
    borderColor: CP.ligne,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  boutonSecondaireTexte: { fontFamily: FP.fort, fontSize: 14.5, color: CP.encre },
  modalNuit: { flex: 1, backgroundColor: '#15171A' },
  modalContenu: { flex: 1, paddingHorizontal: 22, justifyContent: 'space-between', alignItems: 'center' },
  modalBarre: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pastilleNuit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pointAmbre: { width: 8, height: 8, borderRadius: 4, backgroundColor: CP.ambre },
  pastilleNuitTexte: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 13 },
  boutonFermerNuit: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalClient: { fontFamily: FP.titre, fontSize: 28, color: '#FFFFFF', letterSpacing: -0.5 },
  modalMeta: { fontSize: 14.5, color: '#B9BCC2' },
  qrSceneZoom: { width: 312, height: 312, alignItems: 'center', justifyContent: 'center' },
  haloZoom: { position: 'absolute', width: 312, height: 312, borderRadius: 56, backgroundColor: 'rgba(242,178,51,0.38)' },
  qrCadreZoom: {
    width: 292,
    height: 292,
    padding: 18,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeNuitBloc: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 22,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 4,
  },
  codeNuitLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#B9BCC2' },
  codeNuitValeur: { fontFamily: POLICE_MONO, fontSize: 32, fontWeight: '900', letterSpacing: 8, color: CP.ambre, fontVariant: ['tabular-nums'] },
});
