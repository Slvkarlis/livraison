import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Bouton,
  PanneauNotation,
  Pressionnable,
  ROLES_ACTEUR,
  api,
  formatHeure,
  formatMontant,
  libelleEtapePartenaire,
  libelleMotifRefus,
  libelleStatutPartenaire,
  useEvenementsCommandes,
  type CommandeDetail,
} from '@fleetpulse/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plat, sujetDuPlat } from '../client/illustrations';
import { FriseHistorique } from '../FriseHistorique';
import { DecisionCommande } from './DecisionCommande';
import {
  ActionPrincipale,
  CP,
  ErreurPartenaire,
  EtatPartenaire,
  FP,
  MinuteurCommande,
  POLICE_MONO,
  SquelettePartenaire,
  useMaintenant,
  useRessourcePartenaire,
} from './InterfacePartenaire';
import { SuiviPreparation } from './SuiviPreparation';

export default function DetailCommandeRecue() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const maintenant = useMaintenant();
  const insets = useSafeAreaInsets();
  const lire = useCallback(() => {
    if (!/^\d+$/.test(id) || Number(id) <= 0) return Promise.reject(new Error('Référence de commande invalide.'));
    return api.commandeRecue(Number(id));
  }, [id]);
  const r = useRessourcePartenaire(lire);
  const commande = r.donnees;
  const [succes, setSucces] = useState('');
  const [voirHistorique, setVoirHistorique] = useState(false);

  useEvenementsCommandes(e => { if (e.commandeId === Number(id)) void r.charger(); });

  const retour = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/partenaire');
  };

  if (!commande) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + 8 }]}>
        <View style={styles.barreHaut}>
          <Pressionnable accessibilityRole="button" accessibilityLabel="Revenir aux commandes" onPress={retour} style={styles.boutonRond}>
            <Ionicons name="chevron-back" size={22} color={CP.encre} />
          </Pressionnable>
          <Text style={styles.barreTitre}>Commande reçue</Text>
          <View style={{ width: 44 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />
          {r.chargement ? (
            <SquelettePartenaire />
          ) : (
            <EtatPartenaire
              titre="Commande indisponible"
              texte="Actualisez la commande ou revenez à la liste."
              action={<Bouton titre="Revenir aux commandes" onPress={() => router.replace('/partenaire')} />}
            />
          )}
        </ScrollView>
      </View>
    );
  }

  const enCours = ['ACCEPTEE', 'EN_PREPARATION'].includes(commande.statut);
  const collecte = ['PRETE', 'AFFECTEE'].includes(commande.statut);
  const active = ['PENDING_PARTNER', 'ACCEPTEE', 'EN_PREPARATION', 'PRETE', 'AFFECTEE'].includes(commande.statut);
  const annulation = [...commande.historique].reverse().find(h => h.nouveau === 'ANNULEE');

  function majAction(maj: CommandeDetail, message: string) {
    r.setDonnees(maj);
    setSucces(message);
  }

  return (
    <View style={[styles.page, { paddingTop: insets.top + 8 }]}>
      {/* Barre supérieure claire et structurée */}
      <View style={styles.barreHaut}>
        <Pressionnable accessibilityRole="button" accessibilityLabel="Revenir aux commandes" onPress={retour} style={styles.boutonRond}>
          <Ionicons name="chevron-back" size={22} color={CP.encre} />
        </Pressionnable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.barreTitre}>{commande.codeSuivi}</Text>
          <Text style={styles.barreSous}>{libelleStatutPartenaire(commande.statut)}</Text>
        </View>
        {collecte ? (
          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel="Étiquette du colis"
            onPress={() => router.push(`/partenaire/etiquette/${commande.id}`)}
            style={styles.boutonRond}
          >
            <Ionicons name="qr-code-outline" size={20} color={CP.encre} />
          </Pressionnable>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.contenu, { paddingBottom: Math.max(insets.bottom, 24) + 24 }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={r.chargement} onRefresh={() => void r.charger()} tintColor={CP.ambreFonce} />}
      >
        <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />

        {succes ? (
          <View accessibilityLiveRegion="polite" style={styles.banniereSucces}>
            <Ionicons name="checkmark-circle" size={18} color={CP.vert} />
            <Text style={styles.banniereSuccesTexte}>{succes}</Text>
          </View>
        ) : null}

        {/* En-tête client + minuteur */}
        <View style={styles.carteIdentite}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.clientNom}>{commande.clientPrenom}</Text>
            <Text style={styles.clientMeta}>
              Reçue à {formatHeure(new Date(commande.dateCreation))}{commande.zoneNom ? ` · ${commande.zoneNom}` : ''}
            </Text>
          </View>
          {active ? (
            <MinuteurCommande
              depuis={commande.dateCreation}
              echeance={enCours ? commande.pretePrevueLe : null}
              maintenant={maintenant}
            />
          ) : null}
        </View>

        {/* Action principale contextuelle : toujours visible dès l'ouverture sans manipuler de poignée */}
        {commande.statut === 'PENDING_PARTNER' ? (
          <DecisionCommande commande={commande} onDecision={majAction} />
        ) : null}

        {enCours ? <SuiviPreparation commande={commande} onMaj={majAction} /> : null}

        {collecte ? (
          <View style={styles.carteRemise}>
            <View style={styles.remiseHaut}>
              <View style={styles.iconeDisqueVert}>
                <Ionicons name="bicycle" size={22} color={CP.vert} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionCarte}>
                  {commande.livreurPrenom ? `Livreur : ${commande.livreurPrenom}` : 'En attente du livreur'}
                </Text>
                <Text style={styles.clientMeta}>
                  {commande.preteLe ? `Prête depuis ${formatHeure(new Date(commande.preteLe))}` : 'Gardez le colis prêt au comptoir'}
                </Text>
              </View>
            </View>
            <CodeCollecte commandeId={commande.id} />
            <ActionPrincipale
              titre="Ouvrir et imprimer l’étiquette"
              icone="print-outline"
              ton="encre"
              onPress={() => router.push(`/partenaire/etiquette/${commande.id}`)}
            />
          </View>
        ) : null}

        {commande.statut === 'REFUSEE' ? (
          <View style={styles.banniereAlerte}>
            <Text style={styles.alerteTitre}>Refusée{commande.motifRefus ? ` · ${libelleMotifRefus(commande.motifRefus)}` : ''}</Text>
            {commande.commentaireRefus ? <Text style={styles.alerteTexte}>{commande.commentaireRefus}</Text> : null}
          </View>
        ) : null}

        {commande.statut === 'ANNULEE' ? (
          <View style={styles.banniereAlerte}>
            <Text style={styles.alerteTitre}>
              Annulée{annulation ? ` par ${ROLES_ACTEUR[annulation.acteurRole]}` : ''} · ne pas préparer
            </Text>
            <Text style={styles.alerteTexte}>{commande.motifAnnulation ?? 'Aucun motif précisé'}</Text>
          </View>
        ) : null}

        {commande.recupereeLe ? (
          <View style={styles.banniereInfo}>
            <Ionicons name="checkmark-done" size={18} color={CP.vert} />
            <Text style={styles.banniereInfoTexte}>
              Récupérée par {commande.livreurPrenom ?? 'le livreur'} à {formatHeure(new Date(commande.recupereeLe))}
            </Text>
          </View>
        ) : null}

        {/* Ticket des articles avec illustrations vectorielles FleetPulse */}
        <View style={styles.carte}>
          <View style={styles.sectionEntete}>
            <Text accessibilityRole="header" style={styles.sectionCarte}>Articles</Text>
            <View style={styles.compteurArticles}>
              <Text style={styles.compteurArticlesTexte}>{commande.nbArticles}</Text>
            </View>
          </View>

          <View style={{ gap: 12 }}>
            {commande.lignes.map(l => (
              <View key={l.produitId} style={styles.ligneArticle}>
                <View style={styles.visuelPlat}>
                  <Plat sujet={sujetDuPlat(l.nomProduit)} taille={36} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nomPlat}>{l.quantite} × {l.nomProduit}</Text>
                  <Text style={styles.prixUnitaire}>{formatMontant(l.prixUnitaire)} l’unité</Text>
                </View>
                <Text style={styles.sousTotal}>{formatMontant(l.sousTotal)}</Text>
              </View>
            ))}
          </View>

          {commande.notes ? (
            <View style={styles.notesBloc}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="chatbubble-ellipses" size={15} color={CP.ambreFonce} />
                <Text style={styles.notesTitre}>Notes du client</Text>
              </View>
              <Text style={styles.notesTexte}>{commande.notes}</Text>
            </View>
          ) : null}

          <View style={styles.recapBloc}>
            <View style={styles.recapLigne}>
              <Text style={styles.recapLibelle}>Sous-total articles</Text>
              <Text style={styles.recapValeur}>{formatMontant(commande.montantArticles)}</Text>
            </View>
            <View style={styles.recapLigne}>
              <Text style={styles.recapLibelle}>Livraison</Text>
              <Text style={styles.recapValeur}>{formatMontant(commande.fraisLivraison)}</Text>
            </View>
            <View style={[styles.recapLigne, styles.recapTotal]}>
              <Text style={styles.recapTotalLibelle}>Total commande</Text>
              <Text style={styles.recapTotalValeur}>{formatMontant(commande.total)}</Text>
            </View>
          </View>
        </View>

        {commande.statut === 'LIVREE' ? <PanneauNotation commandeId={commande.id} /> : null}

        {/* Historique repliable pour garder l'écran léger */}
        <View style={styles.carte}>
          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel={voirHistorique ? 'Masquer l’historique' : 'Voir l’historique de la commande'}
            onPress={() => setVoirHistorique(!voirHistorique)}
            style={styles.sectionEntete}
          >
            <Text accessibilityRole="header" style={styles.sectionCarte}>Historique ({commande.historique.length})</Text>
            <Ionicons name={voirHistorique ? 'chevron-up' : 'chevron-down'} size={20} color={CP.doux} />
          </Pressionnable>
          {voirHistorique ? <FriseHistorique etapes={commande.historique} libelle={libelleEtapePartenaire} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

function CodeCollecte({ commandeId }: { commandeId: number }) {
  const lire = useCallback(() => api.etiquetteColis(commandeId), [commandeId]);
  const r = useRessourcePartenaire(lire);
  return (
    <>
      <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />
      {r.donnees ? (
        <View style={styles.codeBoite}>
          <Text style={styles.codeLabel}>CODE DE REMISE AU LIVREUR</Text>
          <Text
            accessibilityLabel={`Code de remise ${r.donnees.codeCollecte.split('').join(' ')}`}
            style={styles.codeValeur}
          >
            {r.donnees.codeCollecte}
          </Text>
        </View>
      ) : r.chargement ? (
        <SquelettePartenaire />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: CP.fond },
  barreHaut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  boutonRond: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: CP.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  barreTitre: { fontFamily: FP.fort, fontSize: 15.5, color: CP.encre },
  barreSous: { fontSize: 12, color: CP.doux, marginTop: 1 },
  contenu: { paddingHorizontal: 16, paddingTop: 6, gap: 14 },
  banniereSucces: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CP.vertClair,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
  },
  banniereSuccesTexte: { color: CP.vert, fontFamily: FP.fort, fontSize: 13.5, flex: 1 },
  carteIdentite: {
    backgroundColor: CP.surface,
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clientNom: { fontFamily: FP.titre, fontSize: 24, color: CP.encre, letterSpacing: -0.5 },
  clientMeta: { fontSize: 13.5, color: CP.doux },
  carte: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 14 },
  carteRemise: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 14, borderWidth: 1.5, borderColor: CP.vert },
  remiseHaut: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconeDisqueVert: { width: 44, height: 44, borderRadius: 15, backgroundColor: CP.vertClair, alignItems: 'center', justifyContent: 'center' },
  codeBoite: { backgroundColor: CP.encre, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 16, alignItems: 'center', gap: 6 },
  codeLabel: { color: '#B9BCC2', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8 },
  codeValeur: { fontFamily: POLICE_MONO, fontSize: 32, fontWeight: '900', color: CP.ambre, letterSpacing: 6, fontVariant: ['tabular-nums'] },
  sectionEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionCarte: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, letterSpacing: -0.2 },
  compteurArticles: { minWidth: 26, height: 24, borderRadius: 12, backgroundColor: CP.ambreClair, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  compteurArticlesTexte: { fontFamily: FP.fort, fontSize: 13, color: CP.ambreFonce },
  ligneArticle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  visuelPlat: { width: 46, height: 46, borderRadius: 14, backgroundColor: CP.ambreClair, alignItems: 'center', justifyContent: 'center' },
  nomPlat: { fontFamily: FP.fort, fontSize: 15, color: CP.encre },
  prixUnitaire: { fontSize: 12.5, color: CP.doux, marginTop: 1 },
  sousTotal: { fontFamily: FP.fort, fontSize: 15, color: CP.encre, fontVariant: ['tabular-nums'] },
  notesBloc: { backgroundColor: CP.ambreClair, borderRadius: 16, padding: 12, gap: 5 },
  notesTitre: { fontFamily: FP.fort, fontSize: 13, color: CP.ambreFonce },
  notesTexte: { fontSize: 14.5, color: CP.encre, lineHeight: 20 },
  recapBloc: { borderTopWidth: 1, borderTopColor: CP.ligne, paddingTop: 12, gap: 8 },
  recapLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recapLibelle: { fontSize: 14, color: CP.doux },
  recapValeur: { fontSize: 14, fontWeight: '600', color: CP.encre, fontVariant: ['tabular-nums'] },
  recapTotal: { borderTopWidth: 1, borderTopColor: CP.ligne, paddingTop: 10, marginTop: 2 },
  recapTotalLibelle: { fontFamily: FP.fort, fontSize: 15.5, color: CP.encre },
  recapTotalValeur: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, fontVariant: ['tabular-nums'] },
  banniereAlerte: { backgroundColor: CP.erreurClair, borderRadius: 18, padding: 14, gap: 4 },
  alerteTitre: { fontFamily: FP.fort, fontSize: 15, color: CP.erreur },
  alerteTexte: { fontSize: 14, color: CP.encre, lineHeight: 20 },
  banniereInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: CP.vertClair, borderRadius: 16, padding: 12 },
  banniereInfoTexte: { fontSize: 13.5, fontWeight: '600', color: CP.vert, flex: 1 },
});
