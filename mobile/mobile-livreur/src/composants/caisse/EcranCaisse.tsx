import Ionicons from '@expo/vector-icons/Ionicons';
import {
  EntreeAnimee,
  EtatVide,
  MessageErreur,
  Pressionnable,
  api,
  conseilDepot,
  formatHeure,
  formatMontant,
  libelleSemaine,
  useEvenementsCommandes,
  type CaisseLivreur,
} from '@fleetpulse/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../../theme';
import { CarteBlanche, Etiquette, Segments, VignetteLieu } from '../uiLivreur';

function jourHeure(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} · ${formatHeure(d)}`;
}

// US-504 & US-512 : portefeuille livreur harmonise avec onglets Encaissements / Depots / Releves
export default function EcranCaisse() {
  const insets = useSafeAreaInsets();
  const [caisse, setCaisse] = useState<CaisseLivreur | null>(null);
  const [onglet, setOnglet] = useState<'encaissements' | 'depots' | 'releves'>('encaissements');
  const [erreur, setErreur] = useState<string | null>(null);
  const [rafraichissement, setRafraichissement] = useState(false);

  const charger = useCallback(async () => {
    try {
      setCaisse(await api.caisse());
      setErreur(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  useEvenementsCommandes(() => {
    void charger();
  });

  async function rafraichir() {
    setRafraichissement(true);
    await charger();
    setRafraichissement(false);
  }

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={styles.contenu}
        refreshControl={<RefreshControl refreshing={rafraichissement} onRefresh={rafraichir} tintColor={C.ambreFonce} />}
      >
        <View style={[styles.banniereAmbre, { paddingTop: insets.top + 14 }]}>
          <View style={styles.banniereHaut}>
            <Text style={styles.titre}>Ma caisse</Text>
            {caisse ? (
              <Etiquette
                icone={caisse.solde > 0 ? 'wallet' : 'checkmark-circle'}
                texte={caisse.solde > 0 ? 'À déposer' : 'À jour'}
                ton={caisse.solde > 0 ? 'encre' : 'vert'}
              />
            ) : null}
          </View>
          <Text style={styles.sousTitre}>Suivez vos espèces détenues, vos dépôts et vos gains hebdomadaires.</Text>
        </View>

        <View style={styles.corps}>
          <MessageErreur message={erreur} />

          {!caisse ? (
            <ActivityIndicator color={C.ambreFonce} style={styles.chargement} />
          ) : (
            <>
              {/* Carte vedette : especes en main */}
              <EntreeAnimee rang={0}>
                <View style={styles.carteSolde}>
                  <View style={styles.soldeEntete}>
                    <View style={styles.iconePortefeuille}>
                      <Ionicons name="cash-outline" size={20} color={C.encre} />
                    </View>
                    <Text style={styles.soldeLibelle}>Espèces en main à déposer</Text>
                  </View>
                  <Text style={styles.soldeMontant} adjustsFontSizeToFit numberOfLines={1}>
                    {formatMontant(caisse.solde)}
                  </Text>
                  <Text style={styles.soldeConseil}>{conseilDepot(caisse)}</Text>
                </View>
              </EntreeAnimee>

              {/* Deux tuiles harmonisees : gains et courses */}
              <EntreeAnimee rang={1}>
                <View style={styles.duo}>
                  <CarteBlanche style={styles.tuile}>
                    <View style={[styles.tuileIcone, { backgroundColor: C.vertClair }]}>
                      <Ionicons name="trending-up" size={18} color={C.vert} />
                    </View>
                    <Text style={styles.tuileLibelle}>Gains en attente</Text>
                    <Text style={[styles.tuileValeur, { color: C.vert }]} adjustsFontSizeToFit numberOfLines={1}>
                      {formatMontant(caisse.remunerationEnAttente)}
                    </Text>
                    <Text style={styles.tuileNote}>Prochain closing</Text>
                  </CarteBlanche>

                  <CarteBlanche style={styles.tuile}>
                    <View style={[styles.tuileIcone, { backgroundColor: C.ambreClair }]}>
                      <Ionicons name="bicycle" size={18} color={C.ambreFonce} />
                    </View>
                    <Text style={styles.tuileLibelle}>Courses livrées</Text>
                    <Text style={styles.tuileValeur}>{caisse.missionsEnAttente}</Text>
                    <Text style={styles.tuileNote}>Cette période</Text>
                  </CarteBlanche>
                </View>
              </EntreeAnimee>

              {/* Navigation claire entre les 3 listes financieres */}
              <Segments
                valeur={onglet}
                onChange={setOnglet}
                options={[
                  { cle: 'encaissements', libelle: 'Encaissés', compteur: caisse.commandes.length },
                  { cle: 'depots', libelle: 'Dépôts', compteur: caisse.recus.length },
                  { cle: 'releves', libelle: 'Relevés', compteur: caisse.releves.length },
                ]}
              />

              {onglet === 'encaissements' ? (
                <CarteBlanche style={styles.listeCarte}>
                  {caisse.commandes.length > 0 ? (
                    caisse.commandes.map((c, idx) => (
                      <Pressionnable
                        key={c.commandeId}
                        accessibilityRole="button"
                        accessibilityLabel={`Commande ${c.codeSuivi}, ${formatMontant(c.montantEncaisse)}`}
                        onPress={() => router.push(`/mission/${c.commandeId}`)}
                        style={[styles.ligne, idx > 0 && styles.ligneBordHaut]}
                      >
                        <VignetteLieu nom={c.nomCommerce ?? c.codeSuivi} taille={42} />
                        <View style={styles.flex}>
                          <Text style={styles.ligneTitre} numberOfLines={1}>
                            {c.nomCommerce ?? c.codeSuivi}
                          </Text>
                          <Text style={styles.ligneSous}>
                            {c.codeSuivi} · {jourHeure(c.livreeLe)}
                          </Text>
                        </View>
                        <View style={styles.droite}>
                          <Text style={styles.ligneMontant}>{formatMontant(c.montantEncaisse)}</Text>
                          <Text style={styles.lienAvis}>Voir / Avis</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={C.doux} />
                      </Pressionnable>
                    ))
                  ) : (
                    <EtatVide
                      titre="Aucun encaissement en attente"
                      texte="Les commandes réglées en espèces s’afficheront ici jusqu’à leur dépôt."
                    />
                  )}
                </CarteBlanche>
              ) : null}

              {onglet === 'depots' ? (
                <CarteBlanche style={styles.listeCarte}>
                  {caisse.recus.length > 0 ? (
                    caisse.recus.map((r, idx) => (
                      <View key={r.id} style={[styles.ligne, idx > 0 && styles.ligneBordHaut]}>
                        <View
                          style={[
                            styles.iconeRecu,
                            { backgroundColor: r.statut === 'RAPPROCHE' ? C.vertClair : C.erreurFond },
                          ]}
                        >
                          <Ionicons
                            name={r.statut === 'RAPPROCHE' ? 'checkmark-circle' : 'alert-circle'}
                            size={20}
                            color={r.statut === 'RAPPROCHE' ? C.vert : C.erreur}
                          />
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.ligneTitre}>{r.numeroRecu}</Text>
                          <Text style={styles.ligneSous}>
                            {jourHeure(r.date)} · {r.nbCommandes} course{r.nbCommandes > 1 ? 's' : ''}
                            {r.statut === 'ECART' ? ` · écart ${formatMontant(r.ecart)}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.ligneMontant}>{formatMontant(r.montantRecu)}</Text>
                      </View>
                    ))
                  ) : (
                    <EtatVide
                      titre="Aucun reçu de dépôt"
                      texte="Vos reçus validés par le responsable apparaîtront ici."
                    />
                  )}
                </CarteBlanche>
              ) : null}

              {onglet === 'releves' ? (
                <CarteBlanche style={styles.listeCarte}>
                  {caisse.releves.length > 0 ? (
                    caisse.releves.map((r, idx) => (
                      <View key={r.closingId} style={[styles.ligne, idx > 0 && styles.ligneBordHaut]}>
                        <View style={[styles.iconeRecu, { backgroundColor: C.ambreClair }]}>
                          <Ionicons name="calendar-outline" size={19} color={C.ambreFonce} />
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.ligneTitre}>{libelleSemaine(r.semaine)}</Text>
                          <Text style={styles.ligneSous}>
                            {r.nbMissions} course{r.nbMissions > 1 ? 's' : ''} · {r.distanceKm.toFixed(1).replace('.', ',')} km
                          </Text>
                        </View>
                        <Text style={[styles.ligneMontant, { color: C.vert }]}>{formatMontant(r.remuneration)}</Text>
                      </View>
                    ))
                  ) : (
                    <EtatVide
                      titre="Aucun relevé clôturé"
                      texte="Vos relevés hebdomadaires apparaîtront après chaque clôture comptable."
                    />
                  )}
                </CarteBlanche>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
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
    paddingBottom: 28,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 6,
  },
  banniereHaut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titre: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 28,
    color: C.encre,
    letterSpacing: -0.6,
  },
  sousTitre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3D2B05',
  },
  corps: {
    paddingHorizontal: 16,
    marginTop: -14,
    gap: 12,
  },
  chargement: {
    marginTop: 40,
  },
  carteSolde: {
    backgroundColor: C.encre,
    borderRadius: 24,
    padding: 20,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  soldeEntete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconePortefeuille: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: C.ambre,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldeLibelle: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13.5,
    color: '#D5D7DC',
  },
  soldeMontant: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 38,
    color: C.ambre,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  soldeConseil: {
    fontSize: 13.5,
    color: '#B9BCC2',
    lineHeight: 19,
  },
  duo: {
    flexDirection: 'row',
    gap: 10,
  },
  tuile: {
    flex: 1,
    gap: 4,
  },
  tuileIcone: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tuileLibelle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.doux,
  },
  tuileValeur: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 22,
    color: C.encre,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  tuileNote: {
    fontSize: 12,
    color: C.doux,
  },
  listeCarte: {
    paddingVertical: 6,
  },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  ligneBordHaut: {
    borderTopWidth: 1,
    borderTopColor: C.ligne,
  },
  iconeRecu: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  ligneTitre: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 15,
    color: C.encre,
  },
  ligneSous: {
    fontSize: 12.5,
    color: C.doux,
  },
  droite: {
    alignItems: 'flex-end',
    gap: 2,
  },
  ligneMontant: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 15,
    color: C.encre,
    fontVariant: ['tabular-nums'],
  },
  lienAvis: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.ambreFonce,
  },
});
