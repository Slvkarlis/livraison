import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Bouton, Chargement, MessageErreur, Pressionnable, ajouterProduit, api, distanceKm, formatMontant, quantitePanier, urlMedia, type Commerce, type Produit,
} from '@fleetpulse/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarrePanier, C, CouvertureCommerce, Etiquette, F, Quantite, VignetteCommerce, VisuelProduit, teinte } from '../../composants/client/ui';
import { Plat, sujetDuPlat } from '../../composants/client/illustrations';
import { useMarche } from '../../marche-session';

/** Page commerce : bandeau, informations utiles (frais, distance, paiement) puis le menu, ajout en un geste. */
export default function PageCommerce() {
  // quartier=1 : ouverte depuis l'invitation d'un groupe de quartier, le mode quartier est présélectionné
  const { id, quartier } = useLocalSearchParams<{ id: string; quartier?: string }>();
  const insets = useSafeAreaInsets();
  const { adresse, commerces, memoriser, panier, changer } = useMarche();
  const [commerce, setCommerce] = useState<Commerce | null>(commerces[Number(id)] ?? null);
  const [produits, setProduits] = useState<Produit[] | null>(null);
  const [recherche, setRecherche] = useState('');
  const [fiche, setFiche] = useState<Produit | null>(null);
  const [remplacement, setRemplacement] = useState<{ produit: Produit; quantite: number } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!adresse) return;
    let actif = true;
    (async () => {
      try {
        let c: Commerce | null = commerces[Number(id)] ?? null;
        if (!c) c = (await api.partenaires(adresse.id)).find(x => x.id === Number(id)) ?? null;
        if (!c) { if (actif) setErreur('Ce commerce ne livre pas votre adresse actuelle.'); return; }
        const liste = await api.produits(c.id, adresse.id);
        if (!actif) return;
        setCommerce(c); setProduits(liste); memoriser(c, liste);
      } catch (e) { if (actif) setErreur((e as Error).message); }
    })();
    return () => { actif = false; };
    // Le catalogue est charge une fois par commerce et par adresse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, adresse?.id]);

  const visibles = useMemo(() => (produits ?? []).filter(p => !recherche.trim() || p.nom.toLowerCase().includes(recherche.trim().toLowerCase()))
    .sort((a, b) => Number(b.disponible) - Number(a.disponible)), [produits, recherche]);
  const quantiteDe = (p: Produit) => (panier.partenaireId === p.partenaireId ? panier.lignes.find(l => l.produitId === p.id)?.quantite ?? 0 : 0);

  const viaQuartier = quartier === '1' && commerce?.groupesQuartierActifs === true;
  // Panier deja commence chez ce commerce : il passe en quartier des l'ouverture depuis l'invitation
  useEffect(() => {
    if (viaQuartier && panier.partenaireId === commerce?.id && panier.modeLivraison !== 'QUARTIER') changer({ ...panier, modeLivraison: 'QUARTIER' });
  }, [viaQuartier, panier, commerce?.id, changer]);

  function ajouter(produit: Produit, quantite: number, confirme = false) {
    try {
      let r = ajouterProduit(panier, produit, confirme);
      if (r.confirmation) { setRemplacement({ produit, quantite }); return; }
      if (quantite > 1) r = { ...r, panier: quantitePanier(r.panier, produit.id, Math.min(99, quantiteDe(produit) + quantite)) };
      if (viaQuartier) r = { ...r, panier: { ...r.panier, modeLivraison: 'QUARTIER' } };
      changer(r.panier); setRemplacement(null); setFiche(null);
    } catch (e) { setErreur((e as Error).message); }
  }
  function regler(produit: Produit, n: number) {
    try { changer(quantitePanier(panier, produit.id, n)); } catch (e) { setErreur((e as Error).message); }
  }

  if (!commerce) return erreur ? <View style={{ flex: 1, padding: 20, paddingTop: insets.top + 60 }}><MessageErreur message={erreur} /><Bouton titre="Retour" variante="secondaire" onPress={() => router.back()} /></View> : <Chargement />;
  const couleur = teinte(commerce.nomCommerce);
  const km = adresse && commerce.latitude != null && commerce.longitude != null ? distanceKm(adresse, { latitude: commerce.latitude, longitude: commerce.longitude }) : null;

  return <View style={{ flex: 1, backgroundColor: C.fond }}>
    <FlatList
      data={visibles}
      keyExtractor={p => String(p.id)}
      contentContainerStyle={{ paddingBottom: 140 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<>
        <View>
          <CouvertureCommerce commerce={commerce} hauteur={230 + insets.top} arrondi={0} />
          <View style={[styles.barreHaut, { top: insets.top + 8 }]}>
            <Pressionnable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Retour" style={styles.rond}>
              <Ionicons name="chevron-back" size={22} color={C.encre} />
            </Pressionnable>
          </View>
        </View>
        <View style={styles.identite}>
          <VignetteCommerce commerce={commerce} taille={76} style={styles.logo} />
          <Text style={styles.nom}>{commerce.nomCommerce}</Text>
          <Text style={styles.meta}>{[commerce.categorie, commerce.zoneNom].filter(Boolean).join(' · ')}</Text>
          <View style={styles.infos}>
            <Info icone="bicycle-outline" valeur={commerce.fraisLivraison != null ? formatMontant(commerce.fraisLivraison) : '—'} legende="Livraison" />
            <Info icone="navigate-outline" valeur={km == null ? '—' : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`} legende="Distance" />
            <Info icone="cash-outline" valeur="Espèces" legende="Paiement" />
          </View>
          {commerce.groupesQuartierActifs ? <Etiquette icone="people" ton="violet" texte="Livraison de quartier possible : frais réduits avec vos voisins" /> : null}
          <View style={styles.recherche}>
            <Ionicons name="search" size={18} color={C.doux} />
            <TextInput value={recherche} onChangeText={setRecherche} placeholder={`Rechercher chez ${commerce.nomCommerce}`} placeholderTextColor="#9A9EA6" style={styles.rechercheChamp} accessibilityLabel="Rechercher dans le menu" />
          </View>
          <MessageErreur message={erreur} />
          <Text style={styles.section}>Menu</Text>
          {produits === null ? <Text style={styles.meta}>Chargement du menu…</Text> : !visibles.length ? <Text style={styles.meta}>{produits.length ? 'Aucun produit ne correspond.' : 'Ce commerce n’a pas encore publié de produits.'}</Text> : null}
        </View>
      </>}
      renderItem={({ item: p }) => {
        const n = quantiteDe(p);
        // La ligne ouvre la fiche ; le bouton « + » est un frere (pas un bouton dans un bouton).
        return <View style={[styles.produit, !p.disponible && { opacity: 0.5 }]}>
          <Pressionnable onPress={() => p.disponible && setFiche(p)} disabled={!p.disponible} accessibilityRole="button" accessibilityLabel={`${p.nom}, ${formatMontant(p.prix)}${p.disponible ? '' : ', indisponible'}`}
            style={styles.produitCorps}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.produitNom} numberOfLines={2}>{p.nom}</Text>
              <Text style={styles.produitPrix}>{formatMontant(p.prix)}</Text>
              {!p.disponible ? <Text style={styles.indisponible}>Indisponible pour le moment</Text> : null}
            </View>
            <VisuelProduit produit={p} categorie={commerce.categorie} taille={92} arrondi={18} fond={couleur + '1F'} />
          </Pressionnable>
          {p.disponible ? <View style={styles.produitAction}>
            {n ? <Quantite petit valeur={n} onChanger={v => regler(p, v)} /> :
              <Pressionnable onPress={() => ajouter(p, 1)} accessibilityRole="button" accessibilityLabel={`Ajouter ${p.nom}`} style={styles.plus}><Ionicons name="add" size={22} color={C.encre} /></Pressionnable>}
          </View> : null}
        </View>;
      }}
    />
    <BarrePanier />

    <FicheProduit key={fiche?.id ?? 0} produit={fiche} categorie={commerce.categorie} couleur={couleur} dejaAuPanier={fiche ? quantiteDe(fiche) : 0} onFermer={() => setFiche(null)} onAjouter={(p, n) => ajouter(p, n)} />
    <Modal transparent visible={!!remplacement} animationType="fade" onRequestClose={() => setRemplacement(null)}>
      <View style={styles.voileCentre}>
        <View style={styles.dialogue}>
          <Text style={styles.dialogueTitre}>Commencer un nouveau panier ?</Text>
          <Text style={styles.dialogueTexte}>Votre panier contient des articles d’un autre commerce. Une commande ne concerne qu’un seul commerce.</Text>
          <Bouton titre="Vider et ajouter" onPress={() => remplacement && ajouter(remplacement.produit, remplacement.quantite, true)} />
          <Bouton titre="Garder mon panier" variante="secondaire" onPress={() => setRemplacement(null)} />
        </View>
      </View>
    </Modal>
  </View>;
}

function Info({ icone, valeur, legende }: { icone: keyof typeof Ionicons.glyphMap; valeur: string; legende: string }) {
  return <View style={styles.info}>
    <View style={styles.infoIcone}><Ionicons name={icone} size={20} color={C.encre} /></View>
    <Text style={styles.infoValeur}>{valeur}</Text>
    <Text style={styles.infoLegende}>{legende}</Text>
  </View>;
}

/** Fiche produit en bas d'ecran : quantite et bouton d'ajout avec le prix total. */
function FicheProduit({ produit, categorie, couleur, dejaAuPanier, onFermer, onAjouter }: {
  produit: Produit | null; categorie: string; couleur: string; dejaAuPanier: number; onFermer: () => void; onAjouter: (p: Produit, n: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [n, setN] = useState(1);
  if (!produit) return null;
  return <Modal transparent animationType="slide" visible onRequestClose={onFermer}>
    <View style={styles.voile}>
      <Pressable onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer" style={StyleSheet.absoluteFill} />
      <View style={[styles.fiche, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <View style={[styles.ficheVisuel, { backgroundColor: couleur + '26', overflow: 'hidden' }]}>
          {urlMedia(produit.imageUrl) ? (
            <Image source={{ uri: urlMedia(produit.imageUrl)! }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={produit.nom} />
          ) : (
            <Plat sujet={sujetDuPlat(produit.nom, categorie)} taille={170} />
          )}
          <View style={styles.ficheFermer}><Pressionnable onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer" style={styles.rond}><Ionicons name="close" size={22} color={C.encre} /></Pressionnable></View>
        </View>
        <Text style={styles.ficheNom}>{produit.nom}</Text>
        <Text style={styles.fichePrix}>{formatMontant(produit.prix)}</Text>
        {dejaAuPanier ? <Text style={styles.meta}>Déjà {dejaAuPanier} dans votre panier</Text> : null}
        <View style={styles.ficheBas}>
          <Quantite min={1} valeur={n} onChanger={setN} max={99 - dejaAuPanier} />
          <View style={{ flex: 1 }}><Pressionnable onPress={() => onAjouter(produit, n)} accessibilityRole="button" style={styles.ajouter}>
            <Text style={styles.ajouterTexte}>Ajouter {n} · {formatMontant(produit.prix * n)}</Text>
          </Pressionnable></View>
        </View>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  barreHaut: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  rond: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  identite: { marginTop: -30, backgroundColor: C.fond, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 0, gap: 10 },
  logo: { marginTop: -38, borderWidth: 4, borderColor: C.fond },
  nom: { fontFamily: F.titre, fontSize: 30, color: C.encre, letterSpacing: -0.6 },
  meta: { fontSize: 14, color: C.doux },
  infos: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: 20, paddingVertical: 14, marginVertical: 4 },
  info: { flex: 1, alignItems: 'center', gap: 4 },
  infoIcone: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.ambreClair, alignItems: 'center', justifyContent: 'center' },
  infoValeur: { fontFamily: F.fort, fontSize: 16, color: C.encre },
  infoLegende: { fontSize: 12, color: C.doux },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 12, height: 46, borderWidth: 1, borderColor: C.ligne },
  rechercheChamp: { flex: 1, fontSize: 15, color: C.encre },
  section: { fontFamily: F.titre, fontSize: 24, color: C.encre, marginTop: 8, letterSpacing: -0.4 },
  produit: { marginHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.ligne },
  produitCorps: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  produitNom: { fontFamily: F.fort, fontSize: 17, color: C.encre },
  produitPrix: { fontSize: 15, fontWeight: '700', color: C.encre, fontVariant: ['tabular-nums'] },
  indisponible: { fontSize: 12, fontWeight: '700', color: C.doux },
  produitVisuel: { width: 104, height: 92, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  produitInitiale: { fontSize: 38, fontWeight: '900' },
  produitAction: { position: 'absolute', right: -6, bottom: 4 },
  plus: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  voile: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(21,23,26,0.45)' },
  fiche: { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', gap: 8 },
  ficheVisuel: { height: 230, alignItems: 'center', justifyContent: 'center' },
  ficheInitiale: { fontSize: 90, fontWeight: '900' },
  ficheFermer: { position: 'absolute', top: 14, right: 14 },
  ficheNom: { fontFamily: F.titre, fontSize: 28, color: C.encre, paddingHorizontal: 20, marginTop: 8, letterSpacing: -0.5 },
  fichePrix: { fontSize: 20, fontWeight: '800', color: C.encre, paddingHorizontal: 20 },
  ficheBas: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginTop: 14 },
  ajouter: { height: 54, borderRadius: 27, backgroundColor: C.vert, alignItems: 'center', justifyContent: 'center' },
  ajouterTexte: { color: '#FFFFFF', fontSize: 16, fontFamily: F.titre },
  voileCentre: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(21,23,26,0.45)' },
  dialogue: { backgroundColor: C.surface, borderRadius: 24, padding: 20, gap: 12 },
  dialogueTitre: { fontFamily: F.titre, fontSize: 21, color: C.encre },
  dialogueTexte: { fontSize: 15, color: C.doux, lineHeight: 21 },
});
