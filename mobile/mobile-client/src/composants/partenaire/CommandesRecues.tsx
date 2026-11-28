import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Bouton,
  EntreeAnimee,
  Pressionnable,
  api,
  formatHeure,
  formatMontant,
  jourTunis,
  libelleStatutPartenaire,
  useAuth,
  useEvenementsCommandes,
  useTempsReelConnecte,
  type CommandeDetail,
  type CommandeResume,
  type StatutLivraison,
} from '@fleetpulse/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DecisionCommande } from './DecisionCommande';
import {
  CP,
  ErreurPartenaire,
  EtatPartenaire,
  FP,
  MinuteurCommande,
  PointDirect,
  POLICE_MONO,
  SquelettePartenaire,
  useMaintenant,
  useRessourcePartenaire,
} from './InterfacePartenaire';
import { PanneauBoutique } from './PanneauBoutique';
import { Puce } from './Puce';

const SEGMENTS = [
  { id: 'nouvelles', titre: 'Nouvelles', statuts: ['PENDING_PARTNER'] },
  { id: 'preparation', titre: 'En cuisine', statuts: ['ACCEPTEE', 'EN_PREPARATION'] },
  { id: 'pretes', titre: 'Prêtes', statuts: ['PRETE', 'AFFECTEE'] },
  { id: 'terminees', titre: 'Terminées', statuts: ['RECUPEREE', 'EN_COURS', 'A_PROXIMITE', 'ARRIVEE', 'LIVREE', 'ECHEC', 'RETOURNEE', 'REFUSEE', 'ANNULEE'] },
] as const;

function badgeStatut(statut: StatutLivraison): { texte: string; fond: string; couleur: string; icone: keyof typeof Ionicons.glyphMap } {
  if (statut === 'PENDING_PARTNER') return { texte: 'À accepter', fond: CP.ambreClair, couleur: CP.ambreFonce, icone: 'notifications' };
  if (statut === 'ACCEPTEE') return { texte: 'Acceptée', fond: CP.ambreClair, couleur: CP.ambreFonce, icone: 'checkmark-circle' };
  if (statut === 'EN_PREPARATION') return { texte: 'En cuisine', fond: CP.ambreClair, couleur: CP.ambreFonce, icone: 'flame' };
  if (statut === 'PRETE' || statut === 'AFFECTEE') return { texte: statut === 'AFFECTEE' ? 'Livreur en route' : 'Prête au comptoir', fond: CP.vertClair, couleur: CP.vert, icone: 'bag-check' };
  if (statut === 'REFUSEE' || statut === 'ANNULEE') return { texte: libelleStatutPartenaire(statut), fond: CP.erreurClair, couleur: CP.erreur, icone: 'close-circle' };
  return { texte: libelleStatutPartenaire(statut), fond: CP.fond, couleur: CP.doux, icone: 'checkmark-done' };
}

export default function CommandesRecues() {
  const insets = useSafeAreaInsets();
  const { profil } = useAuth();
  const maintenant = useMaintenant();
  const lire = useCallback(() => api.commandesRecues(), []);
  const r = useRessourcePartenaire(lire);
  const [segment, setSegment] = useState(0);
  const [annonce, setAnnonce] = useState('');
  const [chiffres, setChiffres] = useState<{ jour: string; chiffreAffaires: number } | null>(null);
  const jour = jourTunis(new Date(maintenant));

  const chargerVentes = useCallback(async () => {
    try {
      const ventes = await api.ventesPartenaire(jour, jour);
      setChiffres({ jour, chiffreAffaires: ventes.chiffreAffaires });
    } catch {
      // Les chiffres secondaires ne bloquent jamais le flux de commandes
    }
  }, [jour]);

  useFocusEffect(useCallback(() => { void chargerVentes(); }, [chargerVentes]));
  useEvenementsCommandes(() => { void r.charger(); void chargerVentes(); });

  const direct = useTempsReelConnecte();
  const commandes = r.donnees ?? [];
  const nouvelles = commandes
    .filter(c => c.statut === 'PENDING_PARTNER')
    .sort((a, b) => Date.parse(a.dateCreation) - Date.parse(b.dateCreation));
  const prioritaire = nouvelles[0];
  const commandesDuJour = r.donnees ? commandes.filter(c => jourTunis(new Date(c.dateCreation)) === jour).length : null;

  // Sur l'onglet Nouvelles, la commande prioritaire est deja affichee en ticket complet en haut : on evite le doublon en dessous.
  const duSegment = commandes
    .filter(c => (SEGMENTS[segment].statuts as readonly string[]).includes(c.statut))
    .sort((a, b) => segment === 0 ? Date.parse(a.dateCreation) - Date.parse(b.dateCreation) : Date.parse(b.dateCreation) - Date.parse(a.dateCreation));
  const visibles = segment === 0 && prioritaire ? duSegment.filter(c => c.id !== prioritaire.id) : duSegment;

  function decision(maj: CommandeDetail, message: string) {
    r.setDonnees(avant => avant?.map(c => c.id === maj.id ? maj : c) ?? [maj]);
    setAnnonce(message);
    void r.charger();
    void chargerVentes();
  }

  return (
    <View style={styles.page}>
      <FlatList
        data={visibles}
        keyExtractor={c => String(c.id)}
        contentContainerStyle={styles.liste}
        refreshControl={
          <RefreshControl
            refreshing={r.chargement && !!r.donnees}
            onRefresh={() => { void r.charger(); void chargerVentes(); }}
            tintColor={CP.ambreFonce}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            {/* En-tête ambre FleetPulse bord à bord, arrondi en bas (style Glovo / DESIGN.md) */}
            <View style={[styles.enteteAmbre, { paddingTop: insets.top + 10 }]}>
              <PanneauBoutique compact />

              <View style={styles.salutLigne}>
                <View style={{ flex: 1 }}>
                  <Text accessibilityRole="header" style={styles.titrePrincipal}>
                    {profil?.prenom ? `Bonjour ${profil.prenom}` : 'Aux commandes'}
                  </Text>
                </View>
                <PointDirect actif={direct} surAmbre />
              </View>

              <View style={styles.resumeBandeau}>
                <View style={styles.resumeBloc}>
                  <Text style={styles.resumeValeur}>{commandesDuJour ?? '—'}</Text>
                  <Text style={styles.resumeLegende}>commandes du jour</Text>
                </View>
                <View style={styles.resumeSeparateur} />
                <View style={styles.resumeBloc}>
                  <Text style={styles.resumeValeur}>
                    {chiffres?.jour === jour ? formatMontant(chiffres.chiffreAffaires) : '—'}
                  </Text>
                  <Text style={styles.resumeLegende}>livrées aujourd’hui</Text>
                </View>
              </View>
            </View>

            <View style={styles.corpsHaut}>
              <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />

              {annonce ? (
                <View accessibilityLiveRegion="polite" style={styles.banniereSucces}>
                  <Ionicons name="checkmark-circle" size={18} color={CP.vert} />
                  <Text style={styles.banniereSuccesTexte}>{annonce}</Text>
                </View>
              ) : null}

              {/* Ticket prioritaire complet avec articles visibles directement */}
              {prioritaire ? (
                <TicketPrioritaire
                  key={prioritaire.id}
                  resume={prioritaire}
                  enAttenteEnsuite={Math.max(0, nouvelles.length - 1)}
                  maintenant={maintenant}
                  onDecision={decision}
                />
              ) : null}

              {/* Barre de filtres claire */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segments}>
                {SEGMENTS.map((g, i) => (
                  <Puce
                    key={g.id}
                    libelle={g.titre}
                    actif={segment === i}
                    compteur={commandes.filter(c => (g.statuts as readonly string[]).includes(c.statut)).length}
                    onPress={() => setSegment(i)}
                  />
                ))}
              </ScrollView>

              {segment === 0 && prioritaire && visibles.length > 0 ? (
                <Text style={styles.sousSection}>En file d’attente ({visibles.length})</Text>
              ) : null}
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item, index }) => {
          const badge = badgeStatut(item.statut);
          return (
            <EntreeAnimee rang={Math.min(index, 6)} style={{ paddingHorizontal: 16 }}>
              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel={`Commande ${item.codeSuivi} de ${item.clientPrenom}, ${libelleStatutPartenaire(item.statut)}`}
                onPress={() => router.push(`/partenaire/commande/${item.id}`)}
                style={styles.carteCommande}
              >
                <View style={styles.carteHaut}>
                  <View style={[styles.statutPilule, { backgroundColor: badge.fond }]}>
                    <Ionicons name={badge.icone} size={13} color={badge.couleur} />
                    <Text style={[styles.statutTexte, { color: badge.couleur }]}>{badge.texte}</Text>
                  </View>
                  <Text style={styles.heure}>{formatHeure(new Date(item.dateCreation))}</Text>
                </View>

                <View style={styles.carteMilieu}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.client}>{item.clientPrenom}</Text>
                    <Text style={styles.meta}>
                      {item.codeSuivi} · {item.nbArticles} article{item.nbArticles > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <Text style={styles.montant}>{formatMontant(item.total)}</Text>
                </View>

                <View style={styles.carteBas}>
                  {segment < 3 ? (
                    <MinuteurCommande depuis={item.dateCreation} maintenant={maintenant} compact />
                  ) : (
                    <Text style={styles.meta}>{libelleStatutPartenaire(item.statut)}</Text>
                  )}
                  <View style={styles.ouvrirLien}>
                    <Text style={styles.ouvrirTexte}>Ouvrir</Text>
                    <Ionicons name="chevron-forward" size={16} color={CP.encre} />
                  </View>
                </View>
              </Pressionnable>
            </EntreeAnimee>
          );
        }}
        ListEmptyComponent={
          segment === 0 && prioritaire ? undefined : !r.donnees && r.chargement ? (
            <View style={{ paddingHorizontal: 16 }}><SquelettePartenaire /></View>
          ) : !r.erreur ? (
            <View style={{ paddingHorizontal: 16 }}>
              <EtatPartenaire
                icone={segment === 0 ? 'checkmark-done-circle-outline' : 'receipt-outline'}
                titre={segment === 0 ? 'Aucune commande en attente' : `Rien dans « ${SEGMENTS[segment].titre} »`}
                texte={segment === 0 ? 'Votre comptoir est à jour. Les nouvelles commandes s’afficheront ici avec une alerte sonore.' : 'Les commandes correspondant à cette étape apparaîtront automatiquement ici.'}
                action={<Bouton titre="Actualiser" variante="secondaire" onPress={() => void r.charger()} />}
              />
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

function TicketPrioritaire({
  resume,
  enAttenteEnsuite,
  maintenant,
  onDecision,
}: {
  resume: CommandeResume;
  enAttenteEnsuite: number;
  maintenant: number;
  onDecision: (maj: CommandeDetail, message: string) => void;
}) {
  const lire = useCallback(() => api.commandeRecue(resume.id), [resume.id]);
  const r = useRessourcePartenaire(lire);
  const detail = r.donnees;

  return (
    <View style={styles.ticketPrioritaire}>
      {/* En-tête cliquable qui mène au détail complet si souhaité */}
      <Pressionnable
        accessibilityRole="button"
        accessibilityLabel={`Commande ${resume.codeSuivi} de ${resume.clientPrenom}, ${libelleStatutPartenaire(resume.statut)}`}
        onPress={() => router.push(`/partenaire/commande/${resume.id}`)}
        style={styles.ticketEntete}
      >
        <View style={styles.ticketHautLigne}>
          <View style={styles.nouvelleBadge}>
            <Ionicons name="notifications" size={14} color={CP.encre} />
            <Text style={styles.nouvelleBadgeTexte}>Nouvelle commande</Text>
          </View>
          <MinuteurCommande depuis={resume.dateCreation} maintenant={maintenant} compact />
        </View>

        <View style={styles.ticketClientLigne}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ticketClient}>{resume.clientPrenom}</Text>
            <Text style={styles.ticketCode}>
              {resume.codeSuivi}{detail?.zoneNom ? ` · ${detail.zoneNom}` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.ticketTotal}>{formatMontant(resume.total)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Text style={styles.ticketLienDetail}>Détail</Text>
              <Ionicons name="chevron-forward" size={14} color={CP.ambreFonce} />
            </View>
          </View>
        </View>
      </Pressionnable>

      {/* Articles et note client affichés directement sur le ticket : zéro clic inutile avant d'accepter */}
      {detail ? (
        <View style={styles.ticketArticlesBloc}>
          {detail.lignes.map(l => (
            <View key={l.produitId} style={styles.ligneArticle}>
              <View style={styles.qteBadge}>
                <Text style={styles.qteTexte}>{l.quantite}×</Text>
              </View>
              <Text style={styles.nomArticle} numberOfLines={1}>{l.nomProduit}</Text>
              <Text style={styles.prixArticle}>{formatMontant(l.sousTotal)}</Text>
            </View>
          ))}
          {detail.notes ? (
            <View style={styles.noteClient}>
              <Ionicons name="chatbubble-ellipses-outline" size={16} color={CP.ambreFonce} />
              <Text style={styles.noteTexte}>{detail.notes}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {enAttenteEnsuite > 0 ? (
        <Text style={styles.fileInfo}>
          +{enAttenteEnsuite} autre{enAttenteEnsuite > 1 ? 's' : ''} nouvelle{enAttenteEnsuite > 1 ? 's' : ''} commande{enAttenteEnsuite > 1 ? 's' : ''} derrière celle-ci
        </Text>
      ) : null}

      <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />

      {detail?.statut === 'PENDING_PARTNER' ? (
        <DecisionCommande commande={detail} onDecision={onDecision} dansCarte />
      ) : r.chargement ? (
        <SquelettePartenaire />
      ) : (
        <Bouton titre="Actualiser la commande" variante="secondaire" onPress={() => void r.charger()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: CP.fond },
  liste: { paddingBottom: 120, flexGrow: 1 },
  enteteAmbre: {
    backgroundColor: CP.ambre,
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    gap: 14,
  },
  salutLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  titrePrincipal: { fontFamily: FP.titre, fontSize: 27, lineHeight: 32, letterSpacing: -0.6, color: CP.encre },
  resumeBandeau: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  resumeBloc: { flex: 1, gap: 2 },
  resumeSeparateur: { width: 1, height: 30, backgroundColor: CP.ligne, marginHorizontal: 14 },
  resumeValeur: { fontFamily: FP.titre, fontSize: 20, color: CP.encre, fontVariant: ['tabular-nums'], letterSpacing: -0.4 },
  resumeLegende: { fontSize: 12.5, color: CP.doux, fontWeight: '600' },
  corpsHaut: { paddingHorizontal: 16, gap: 14 },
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
  segments: { gap: 8, paddingVertical: 2 },
  sousSection: { fontFamily: FP.fort, fontSize: 14, color: CP.doux },
  ticketPrioritaire: {
    backgroundColor: CP.surface,
    borderRadius: 24,
    padding: 16,
    gap: 14,
    borderWidth: 2,
    borderColor: CP.ambre,
    shadowColor: '#7A5200',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  ticketEntete: { gap: 10 },
  ticketHautLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nouvelleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CP.ambre,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  nouvelleBadgeTexte: { fontFamily: FP.fort, fontSize: 12.5, color: CP.encre },
  ticketClientLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  ticketClient: { fontFamily: FP.titre, fontSize: 22, color: CP.encre, letterSpacing: -0.4 },
  ticketCode: { fontFamily: POLICE_MONO, fontSize: 13, color: CP.doux, marginTop: 2 },
  ticketTotal: { fontFamily: FP.titre, fontSize: 20, color: CP.encre, fontVariant: ['tabular-nums'] },
  ticketLienDetail: { fontSize: 12.5, fontFamily: FP.fort, color: CP.ambreFonce },
  ticketArticlesBloc: {
    backgroundColor: CP.fond,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  ligneArticle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qteBadge: { minWidth: 28, height: 24, borderRadius: 8, backgroundColor: CP.ambreClair, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  qteTexte: { fontFamily: FP.fort, fontSize: 12.5, color: CP.ambreFonce },
  nomArticle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: CP.encre },
  prixArticle: { fontSize: 13.5, fontWeight: '700', color: CP.doux, fontVariant: ['tabular-nums'] },
  noteClient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CP.ambreClair,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 2,
  },
  noteTexte: { flex: 1, fontSize: 13.5, fontWeight: '600', color: CP.encre },
  fileInfo: { fontSize: 12.5, color: CP.ambreFonce, fontWeight: '700' },
  carteCommande: {
    backgroundColor: CP.surface,
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  carteHaut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statutPilule: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statutTexte: { fontSize: 12, fontFamily: FP.fort },
  heure: { fontSize: 13, color: CP.doux, fontVariant: ['tabular-nums'] },
  carteMilieu: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  client: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, letterSpacing: -0.2 },
  meta: { fontSize: 13, color: CP.doux },
  montant: { fontFamily: FP.titre, fontSize: 17, color: CP.encre, fontVariant: ['tabular-nums'] },
  carteBas: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: CP.ligne,
    paddingTop: 10,
  },
  ouvrirLien: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ouvrirTexte: { fontFamily: FP.fort, fontSize: 13.5, color: CP.encre },
});
