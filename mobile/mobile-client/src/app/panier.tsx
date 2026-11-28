import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ApiError, MessageErreur, Pressionnable, api, formatMontant, nouvelleCle, panierVide, quantitePanier, verifierPanier,
  type DevisCommande, type Livraison, type PanierEnvoi,
} from '@fleetpulse/shared';
import * as Linking from 'expo-linking';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CarteLeaflet } from '../composants/CarteLeaflet';
import { ChoixLivraison } from '../composants/ChoixLivraison';
import { C, F, Quantite, VignetteCommerce } from '../composants/client/ui';
import { useMarche } from '../marche-session';

/** Paiement : tout sur un ecran, le total se recalcule seul a chaque changement, un seul bouton pour commander. */
export default function Panier() {
  const insets = useSafeAreaInsets();
  const { panier, changer, attente, confirmer, adresse, commercePanier, produits } = useMarche();
  const modeLivraison = panier.modeLivraison ?? 'PRIVEE';
  const [modePaiement, setModePaiement] = useState<'COD' | 'CARTE'>('COD'), [carteActive, setCarteActive] = useState(false);
  const [resultat, setResultat] = useState<{ cle: string; devis: DevisCommande | null } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null), [envoi, setEnvoi] = useState(false);
  const verrou = useRef(false);
  useFocusEffect(useCallback(() => { api.carteQuartier().then(c => setCarteActive(c.active)).catch(() => setCarteActive(false)); }, []));

  const corps = useCallback((): PanierEnvoi | null => (panier.partenaireId && adresse
    ? { partenaireId: panier.partenaireId, adresseId: adresse.id, lignes: panier.lignes, notes: panier.notes, modePaiement, modeLivraison } : null),
  [panier, adresse, modePaiement, modeLivraison]);

  // Devis automatique : recalcule (court delai pour la saisie de la note) des que le panier, l'adresse ou un choix change.
  const envoiPrevu = corps();
  const cle = envoiPrevu && !verifierPanier(panier) ? JSON.stringify(envoiPrevu) : '';
  const devis = resultat && resultat.cle === cle ? resultat.devis : null;
  const calcul = !!cle && resultat?.cle !== cle;
  useEffect(() => {
    if (!cle) return;
    const requete = JSON.parse(cle) as PanierEnvoi;
    const minuterie = setTimeout(() => {
      api.devisCommande(requete).then(d => { setResultat({ cle, devis: d }); setErreur(null); })
        .catch(e => { setResultat({ cle, devis: null }); setErreur((e as Error).message); });
    }, 400);
    return () => clearTimeout(minuterie);
  }, [cle]);

  async function commander() {
    if (verrou.current || (!attente && !devis)) return;
    const c = corps(); if (!c) return;
    verrou.current = true; setEnvoi(true); setErreur(null);
    const requete = attente ?? { ...c, cleIdempotence: nouvelleCle(), devisEmpreinte: devis!.empreinte };
    confirmer(requete);
    try {
      const commande = await api.commander<Livraison>(requete); confirmer(null); changer(panierVide());
      router.replace({ pathname: '/commande/[id]', params: { id: String(commande.id), message: commande.modePaiement === 'CARTE' ? 'Commande envoyée. Autorisez le paiement par carte.' : 'Commande envoyée au commerce. Vous serez prévenu dès qu’il l’accepte.' } });
      if (commande.urlPaiementCarte) await Linking.openURL(commande.urlPaiementCarte);
    } catch (e) {
      setErreur((e as Error).message);
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401) confirmer(null);
    } finally { verrou.current = false; setEnvoi(false); }
  }

  const retour = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!panier.lignes.length) return <View style={[styles.page, styles.vide, { paddingTop: insets.top + 60 }]}>
    <Ionicons name="bag-outline" size={48} color={C.doux} />
    <Text style={styles.videTitre}>Votre panier est vide</Text>
    <Text style={styles.videTexte}>Ajoutez des produits depuis un commerce pour passer commande.</Text>
    <Pressionnable onPress={() => router.replace('/')} accessibilityRole="button" style={styles.commander}><Text style={styles.commanderTexte}>Voir les commerces</Text></Pressionnable>
  </View>;

  const nb = panier.lignes.reduce((n, l) => n + l.quantite, 0);
  const sousTotal = panier.lignes.reduce((s, l) => s + (produits[l.produitId]?.prix ?? 0) * l.quantite, 0);
  const bloque = envoi || attente !== null;

  return <View style={styles.page}>
    <View style={[styles.entete, { paddingTop: insets.top + 8 }]}>
      <Pressionnable onPress={retour} accessibilityRole="button" accessibilityLabel="Retour" style={styles.rond}><Ionicons name="chevron-back" size={22} color={C.encre} /></Pressionnable>
      <Text style={styles.enteteTitre}>Votre commande</Text>
      <View style={{ width: 44 }} />
    </View>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 150 }} keyboardShouldPersistTaps="handled">
      <Section>
        <View style={styles.commerce}>
          {commercePanier ? <VignetteCommerce commerce={commercePanier} taille={44} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.commerceNom}>{commercePanier?.nomCommerce ?? devis?.nomPartenaire ?? 'Commerce'}</Text>
            <Text style={styles.doux}>{nb} article{nb > 1 ? 's' : ''}</Text>
          </View>
          {commercePanier ? <Pressionnable onPress={() => router.push(`/commerce/${commercePanier.id}`)} accessibilityRole="button" style={styles.lien}><Ionicons name="add" size={16} color={C.ambreFonce} /><Text style={styles.lienTexte}>Ajouter</Text></Pressionnable> : null}
        </View>
        {panier.lignes.map(l => {
          const p = produits[l.produitId], nom = p?.nom ?? devis?.lignes.find(x => x.produitId === l.produitId)?.nomProduit ?? `Produit ${l.produitId}`;
          return <View key={l.produitId} style={styles.ligne}>
            <View style={{ flex: 1 }}>
              <Text style={styles.ligneNom} numberOfLines={2}>{nom}</Text>
              {p ? <Text style={styles.doux}>{formatMontant(p.prix * l.quantite)}</Text> : null}
            </View>
            <Quantite petit valeur={l.quantite} onChanger={v => changer(quantitePanier(panier, l.produitId, v))} />
          </View>;
        })}
        <View style={styles.note}>
          <Ionicons name="chatbubble-ellipses-outline" size={18} color={C.doux} />
          <TextInput value={panier.notes} onChangeText={notes => changer({ ...panier, notes })} placeholder="Une précision pour le commerce ? (allergie, sans oignon…)" placeholderTextColor="#9A9EA6"
            maxLength={500} multiline style={styles.noteChamp} editable={!bloque} accessibilityLabel="Note pour le commerce" />
        </View>
      </Section>

      <Section titre="Adresse de livraison">
        {adresse ? <>
          <View pointerEvents="none" style={styles.carte}>
            <CarteLeaflet key={adresse.id} centre={adresse} zoom={16} interactive={false} marqueur style={{ flex: 1 }} />
          </View>
          <Pressionnable onPress={() => router.push('/adresses')} accessibilityRole="button" accessibilityLabel="Changer l’adresse de livraison" style={styles.adresse}>
            <Ionicons name="location" size={22} color={C.ambreFonce} />
            <View style={{ flex: 1 }}>
              <Text style={styles.ligneNom}>{adresse.libelle}</Text>
              <Text style={styles.doux} numberOfLines={2}>{adresse.adresse}</Text>
            </View>
            <Text style={styles.lienTexte}>Changer</Text>
          </Pressionnable>
        </> : <Text style={styles.doux}>Choisissez une adresse depuis l’accueil.</Text>}
      </Section>

      <Section>
        <ChoixLivraison mode={modeLivraison} quartierActif={commercePanier?.groupesQuartierActifs === true} desactive={bloque}
          onChanger={mode => changer({ ...panier, modeLivraison: mode })} />
      </Section>

      <Section titre="Paiement">
        <Option icone="cash-outline" titre="Espèces à la livraison" detail="Vous payez le livreur à la remise du colis." actif={modePaiement === 'COD'} onPress={() => setModePaiement('COD')} desactive={bloque} />
        {carteActive ? <Option icone="card-outline" titre="Carte bancaire" detail="Montant autorisé maintenant, seul le prix final est débité." actif={modePaiement === 'CARTE'} onPress={() => setModePaiement('CARTE')} desactive={bloque} /> : null}
      </Section>

      <Section titre="Récapitulatif">
        <Ligne libelle="Articles" valeur={formatMontant(devis?.montantArticles ?? sousTotal)} />
        <Ligne libelle="Livraison" valeur={devis ? (devis.fraisLivraison === 0 ? 'Offerte' : formatMontant(devis.fraisLivraison)) : '…'} accent={devis?.groupeDisponible ? `Quartier ${devis.groupeDisponible.reduction === 1 ? 'gratuit' : '−' + Math.round(devis.groupeDisponible.reduction * 100) + ' %'}` : undefined} />
        <View style={styles.separateur} />
        <Ligne libelle="Total" valeur={devis ? formatMontant(devis.total) : '…'} fort />
        {modeLivraison === 'QUARTIER' && devis && !devis.groupeDisponible ? <Text style={styles.doux}>Si un voisin commande chez ce commerce pendant la fenêtre de quartier, vos frais baissent automatiquement. Ils ne peuvent pas augmenter.</Text> : null}
      </Section>
      <MessageErreur message={erreur} />
      {attente ? <Text style={styles.doux}>La confirmation précédente n’a pas reçu de réponse. Réessayez : la même commande sera retrouvée, sans doublon.</Text> : null}
    </ScrollView>

    <View style={[styles.pied, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
      <Pressionnable onPress={() => void commander()} disabled={bloque && !attente || (!devis && !attente) || envoi} accessibilityRole="button"
        accessibilityLabel={devis ? `Commander, total ${formatMontant(devis.total)}` : 'Calcul du total en cours'}
        style={[styles.commander, ((!devis && !attente) || envoi) && styles.commanderInactif]}>
        {envoi || calcul ? <ActivityIndicator color="#FFFFFF" /> : null}
        <Text style={styles.commanderTexte}>{attente ? 'Réessayer la confirmation' : !devis ? 'Calcul du total…' : `Commander · ${formatMontant(devis.total)}`}</Text>
      </Pressionnable>
      <Text style={styles.piedTexte}>{modePaiement === 'CARTE' ? 'Paiement par carte autorisé à l’étape suivante' : 'Paiement en espèces à la livraison'}</Text>
    </View>
  </View>;
}

function Section({ titre, children }: { titre?: string; children: React.ReactNode }) {
  return <View style={styles.section}>{titre ? <Text style={styles.sectionTitre}>{titre}</Text> : null}{children}</View>;
}
function Ligne({ libelle, valeur, fort, accent }: { libelle: string; valeur: string; fort?: boolean; accent?: string }) {
  return <View style={styles.recapLigne}>
    <Text style={[styles.recapLibelle, fort && styles.recapFort]}>{libelle}{accent ? <Text style={styles.recapAccent}>  {accent}</Text> : null}</Text>
    <Text style={[styles.recapValeur, fort && styles.recapFort]}>{valeur}</Text>
  </View>;
}
function Option({ icone, titre, detail, actif, onPress, desactive }: { icone: keyof typeof Ionicons.glyphMap; titre: string; detail: string; actif: boolean; onPress: () => void; desactive?: boolean }) {
  return <Pressionnable onPress={onPress} disabled={desactive} accessibilityRole="button" accessibilityLabel={titre} style={[styles.option, actif && styles.optionActive]}>
    <Ionicons name={icone} size={22} color={actif ? C.encre : C.doux} />
    <View style={{ flex: 1 }}><Text style={styles.ligneNom}>{titre}</Text><Text style={styles.doux}>{detail}</Text></View>
    <Ionicons name={actif ? 'radio-button-on' : 'radio-button-off'} size={22} color={actif ? C.ambreFonce : C.doux} />
  </Pressionnable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.fond },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  enteteTitre: { fontFamily: F.titre, fontSize: 20, color: C.encre },
  rond: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  section: { backgroundColor: C.surface, borderRadius: 22, padding: 16, gap: 10 },
  sectionTitre: { fontFamily: F.titre, fontSize: 20, color: C.encre, letterSpacing: -0.3 },
  commerce: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 6 },
  commerceNom: { fontFamily: F.titre, fontSize: 18, color: C.encre },
  doux: { fontSize: 13, color: C.doux, lineHeight: 19 },
  lien: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: C.ambreClair },
  lienTexte: { color: C.ambreFonce, fontWeight: '800' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: C.ligne },
  ligneNom: { fontSize: 15, fontWeight: '800', color: C.encre },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, backgroundColor: C.fond, marginTop: 4 },
  noteChamp: { flex: 1, fontSize: 14, color: C.encre, minHeight: 22 },
  carte: { height: 120, borderRadius: 16, overflow: 'hidden' },
  adresse: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: C.ligne },
  optionActive: { borderColor: C.ambre, backgroundColor: C.ambreClair },
  recapLigne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  recapLibelle: { fontSize: 15, color: C.doux },
  recapValeur: { fontSize: 15, color: C.encre, fontWeight: '700', fontVariant: ['tabular-nums'] },
  recapAccent: { color: C.violet, fontWeight: '800', fontSize: 13 },
  recapFort: { fontFamily: F.titre, fontSize: 20, color: C.encre },
  separateur: { height: 1, backgroundColor: C.ligne, marginVertical: 2 },
  pied: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.fond, gap: 6,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -4 }, elevation: 10 },
  commander: { flexDirection: 'row', gap: 10, height: 56, borderRadius: 28, backgroundColor: C.vert, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  commanderInactif: { backgroundColor: '#8DB8A2' },
  commanderTexte: { color: '#FFFFFF', fontSize: 17, fontFamily: F.titre },
  piedTexte: { textAlign: 'center', fontSize: 12, color: C.doux },
  vide: { alignItems: 'center', gap: 10, padding: 24 },
  videTitre: { fontFamily: F.titre, fontSize: 24, color: C.encre },
  videTexte: { fontSize: 15, color: C.doux, textAlign: 'center', marginBottom: 10 },
});
