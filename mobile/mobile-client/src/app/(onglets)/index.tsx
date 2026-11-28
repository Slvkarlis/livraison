import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Bouton, Chargement, MessageErreur, PastilleStatut, Pressionnable, api, distanceKm, formatMontant, useAuth, useConfiguration,
  useEvenementsCommandes, type Adresse, type Commerce, type Livraison,
} from '@fleetpulse/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { definirAdresse, useAdresseChoisie } from '../../brouillon';
import { BandeauQuartier } from '../../composants/BandeauQuartier';
import { FeuilleAdresse } from '../../composants/client/FeuilleAdresse';
import { ADRESSES_DEMO, LocalisationRefusee, adresseDe, positionActuelle } from '../../composants/client/localisation';
import { BarrePanier, C, CATEGORIES, CouvertureCommerce, F, VignetteCommerce, categorieDe } from '../../composants/client/ui';
import { Categorie, sujetDeCategorie } from '../../composants/client/illustrations';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { EntreeAnimee } from '@fleetpulse/shared';
import { useMarche } from '../../marche-session';

const TERMINES = ['LIVREE', 'ANNULEE', 'REFUSEE', 'RETOURNEE', 'ECHEC'];

/** Accueil client : l'adresse de livraison d'abord, puis directement les commerces qui livrent chez vous. */
export default function Accueil() {
  const { adresses, adresse, choisirAdresse, rechargerAdresses } = useMarche();
  const point = useAdresseChoisie();
  if (adresses === null) return <Chargement />;
  const enregistree = async (a: Adresse) => { definirAdresse(null); await rechargerAdresses(); choisirAdresse(a.id); };
  return <>
    {!adresses.length ? <Bienvenue onAdresse={a => void enregistree(a)} /> : adresse ? <Catalogue key={adresse.id} adresse={adresse} /> : <Chargement />}
    <FeuilleAdresse point={point} onFermer={() => definirAdresse(null)} onEnregistree={a => void enregistree(a)} />
  </>;
}

/** Premier lancement : on explique pourquoi la position est utile, puis on la demande (ou on place l'adresse sur la carte). */
function Bienvenue({ onAdresse }: { onAdresse: (a: Adresse) => void }) {
  const insets = useSafeAreaInsets();
  const { profil } = useAuth();
  const { demonstration } = useConfiguration();
  const [envoi, setEnvoi] = useState(false), [erreur, setErreur] = useState<string | null>(null);

  async function utiliserPosition() {
    setEnvoi(true); setErreur(null);
    try {
      const position = await positionActuelle();
      definirAdresse({ adresse: await adresseDe(position), ...position });
    } catch (e) {
      setErreur(e instanceof LocalisationRefusee ? e.message : (e as Error).message || 'Position introuvable.');
    } finally { setEnvoi(false); }
  }
  async function adresseDemo(d: (typeof ADRESSES_DEMO)[number]) {
    setEnvoi(true); setErreur(null);
    try { onAdresse(await api.sauverAdresse(null, { libelle: d.libelle, adresse: d.adresse, ...d.position })); }
    catch (e) { setErreur((e as Error).message); } finally { setEnvoi(false); }
  }

  return <ScrollView style={{ backgroundColor: C.ambre }} contentContainerStyle={[styles.bienvenue, { paddingTop: insets.top + 24 }]}>
    <Text style={styles.bienvenueSalut}>Bienvenue{profil?.prenom ? `, ${profil.prenom}` : ''}</Text>
    <View style={styles.carteLocalisation}>
      <View style={styles.localisationIcone}><Ionicons name="navigate" size={34} color="#FFFFFF" /></View>
      <Text style={styles.localisationTitre}>Où souhaitez-vous être livré ?</Text>
      <Text style={styles.localisationTexte}>Nous utilisons votre position pour vous montrer les commerces qui livrent chez vous. Elle n’est jamais partagée avec les autres clients.</Text>
      <View style={styles.avantages}>
        {([['storefront-outline', 'Les commerces de votre quartier'], ['time-outline', 'Une estimation de livraison fiable'], ['bicycle-outline', 'Un livreur qui trouve votre porte']] as const).map(([icone, texte]) =>
          <View key={texte} style={styles.avantage}><Ionicons name={icone} size={20} color={C.ambreFonce} /><Text style={styles.avantageTexte}>{texte}</Text></View>)}
      </View>
      <MessageErreur message={erreur} />
      <Bouton titre="Utiliser ma position" chargement={envoi} onPress={() => void utiliserPosition()} icone={<Ionicons name="locate" size={18} color={C.encre} />} />
      <Bouton titre="Choisir sur la carte" variante="secondaire" desactive={envoi} onPress={() => router.push('/choisir-adresse')} icone={<Ionicons name="map-outline" size={18} color={C.encre} />} />
      {demonstration ? <View style={styles.demo}>
        <Text style={styles.demoTitre}>Mode démonstration · adresses dans les zones de test</Text>
        {ADRESSES_DEMO.map(d => <Pressionnable key={d.libelle} onPress={() => void adresseDemo(d)} disabled={envoi} accessibilityRole="button" style={styles.demoChoix}>
          <Ionicons name="location-outline" size={18} color={C.ambreFonce} /><Text style={styles.demoTexte}>{d.adresse}</Text>
        </Pressionnable>)}
      </View> : null}
    </View>
  </ScrollView>;
}

function Catalogue({ adresse }: { adresse: Adresse }) {
  const insets = useSafeAreaInsets();
  const { profil } = useAuth();
  const { memoriser } = useMarche();
  const [commerces, setCommerces] = useState<Commerce[] | null>(null);
  const [recherche, setRecherche] = useState(''), [categorie, setCategorie] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<Livraison[]>([]);
  const [groupesOuverts, setGroupesOuverts] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null), [rafraichissement, setRafraichissement] = useState(false);

  const charger = useCallback(() => Promise.all([
    api.partenaires(adresse.id).then(c => { setCommerces(c); setErreur(null); }).catch(e => { setCommerces([]); setErreur((e as Error).message); }),
    api.mesLivraisons().then(l => setEnCours(l.filter(x => !TERMINES.includes(x.statut)))).catch(() => {}),
  ]), [adresse.id]);
  useEffect(() => { void charger(); }, [charger]);
  useFocusEffect(useCallback(() => { api.mesLivraisons().then(l => setEnCours(l.filter(x => !TERMINES.includes(x.statut)))).catch(() => {}); }, []));
  useEvenementsCommandes(() => { api.mesLivraisons().then(l => setEnCours(l.filter(x => !TERMINES.includes(x.statut)))).catch(() => {}); });

  // Filtres faits sur place : les categories restent visibles quelle que soit la selection.
  const presentes = useMemo(() => CATEGORIES.filter(c => commerces?.some(x => categorieDe(x.categorie).cle === c.cle)), [commerces]);
  const quartier = commerces?.find(c => c.groupesQuartierActifs) ?? null;
  const visibles = useMemo(() => (commerces ?? []).filter(c => (!categorie || categorieDe(c.categorie).cle === categorie)
    && (!recherche.trim() || `${c.nomCommerce} ${c.categorie}`.toLowerCase().includes(recherche.trim().toLowerCase()))), [commerces, categorie, recherche]);

  return <View style={{ flex: 1, backgroundColor: C.fond }}>
    <FlatList
      data={visibles}
      keyExtractor={c => String(c.id)}
      contentContainerStyle={{ paddingBottom: 200 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={rafraichissement} onRefresh={async () => { setRafraichissement(true); await charger(); setRafraichissement(false); }} tintColor={C.ambre} />}
      ListHeaderComponent={<>
        <View style={[styles.entete, { paddingTop: insets.top + 10 }]}>
          <Pressionnable onPress={() => router.push('/adresses')} accessibilityRole="button" accessibilityLabel={`Adresse de livraison : ${adresse.libelle}, ${adresse.adresse}. Changer`} style={styles.pastilleAdresse}>
            <Ionicons name="location" size={18} color={C.encre} />
            <Text style={styles.pastilleTexte} numberOfLines={1}>{adresse.adresse}</Text>
            <Ionicons name="chevron-down" size={18} color={C.encre} />
          </Pressionnable>
          <Text style={styles.question}>{profil?.prenom ? `${profil.prenom}, qu’est-ce qui vous ferait plaisir ?` : 'Qu’est-ce qui vous ferait plaisir ?'}</Text>
          <View style={styles.recherche}>
            <Ionicons name="search" size={20} color={C.doux} />
            <TextInput value={recherche} onChangeText={setRecherche} placeholder="Rechercher un commerce" placeholderTextColor="#8A8E95" style={styles.rechercheChamp} accessibilityLabel="Rechercher un commerce" returnKeyType="search" />
            {recherche ? <Pressionnable onPress={() => setRecherche('')} accessibilityRole="button" accessibilityLabel="Effacer la recherche"><Ionicons name="close-circle" size={20} color={C.doux} /></Pressionnable> : null}
          </View>
          {presentes.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
            {[{ cle: null, libelle: 'Tout' }, ...presentes].map(c => {
              const actif = categorie === c.cle;
              return <Pressionnable key={c.libelle} onPress={() => setCategorie(actif ? null : c.cle)} accessibilityRole="button" accessibilityLabel={`${c.libelle}${actif ? ', sélectionné' : ''}`} style={styles.categorie}>
                <View style={[styles.bulle, actif && styles.bulleActive]}><Categorie sujet={c.cle ? sujetDeCategorie(c.cle) : 'Tout'} taille={58} /></View>
                <View style={[styles.etiquetteCategorie, actif && { backgroundColor: C.encre }]}><Text style={[styles.categorieTexte, actif && { color: '#FFFFFF' }]}>{c.libelle}</Text></View>
              </Pressionnable>;
            })}
          </ScrollView> : null}
        </View>

        {enCours.map(l => <Pressionnable key={l.id} onPress={() => router.push(`/commande/${l.id}`)} accessibilityRole="button" style={styles.enCours}>
          <View style={styles.enCoursIcone}><Ionicons name="bicycle" size={22} color={C.encre} /></View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.enCoursTitre} numberOfLines={1}>{l.nomPartenaire ?? l.codeSuivi}</Text>
            <PastilleStatut statut={l.statut} />
          </View>
          <Text style={styles.enCoursLien}>Suivre</Text>
        </Pressionnable>)}

        <View style={{ paddingHorizontal: 16 }}><BandeauQuartier adresseId={adresse.id} compact onGroupes={setGroupesOuverts} /></View>
        <MessageErreur message={erreur} />
        <View style={styles.sectionLigne}>
          <Text style={styles.section}>{categorie ? categorieDe(categorie).libelle : 'Près de chez vous'}</Text>
          {commerces ? <Text style={styles.sectionCompte}>{visibles.length} commerce{visibles.length > 1 ? 's' : ''}</Text> : null}
        </View>
        {commerces === null ? <ActivityIndicator color={C.ambre} style={{ marginTop: 30 }} /> : null}
      </>}
      ListEmptyComponent={commerces === null ? undefined : <View style={styles.vide}>
        <Ionicons name={commerces.length ? 'search-outline' : 'map-outline'} size={40} color={C.doux} />
        <Text style={styles.videTitre}>{commerces.length ? 'Aucun résultat' : 'Pas encore de commerce ici'}</Text>
        <Text style={styles.videTexte}>{commerces.length ? 'Essayez un autre mot ou une autre catégorie.' : 'Aucun commerce ouvert ne livre cette adresse pour le moment. Essayez une autre adresse.'}</Text>
        {!commerces.length ? <Bouton titre="Changer d’adresse" variante="secondaire" onPress={() => router.push('/adresses')} /> : null}
      </View>}
      renderItem={({ item, index }) => <>
        <EntreeAnimee rang={Math.min(index, 6)}><CarteCommerce commerce={item} adresse={adresse} onOuvrir={() => { memoriser(item); router.push(`/commerce/${item.id}`); }} /></EntreeAnimee>
        {index === 0 && quartier && !groupesOuverts && !recherche && !categorie ? <BanniereQuartier commerce={quartier} onOuvrir={() => { memoriser(quartier); router.push(`/commerce/${quartier.id}`); }} /> : null}
      </>}
    />
    <BarrePanier bas={96} />
  </View>;
}

function CarteCommerce({ commerce, adresse, onOuvrir }: { commerce: Commerce; adresse: Adresse; onOuvrir: () => void }) {
  const km = commerce.latitude != null && commerce.longitude != null ? distanceKm(adresse, { latitude: commerce.latitude, longitude: commerce.longitude }) : null;
  const distance = km == null ? null : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
  return <Pressionnable onPress={onOuvrir} accessibilityRole="button" accessibilityLabel={`${commerce.nomCommerce}, ${commerce.categorie}${distance ? ', à ' + distance : ''}`} style={styles.commerce}>
    <View>
      <CouvertureCommerce commerce={commerce} hauteur={132} />
      {commerce.groupesQuartierActifs ? <View style={styles.ruban}><Ionicons name="people" size={13} color="#FFFFFF" /><Text style={styles.rubanTexte}>Quartier −50 %</Text></View> : null}
      <VignetteCommerce commerce={commerce} taille={52} style={styles.logo} />
    </View>
    <View style={styles.commerceCorps}>
      <Text style={styles.commerceNom} numberOfLines={1}>{commerce.nomCommerce}</Text>
      <View style={styles.commerceLigne}>
        <Text style={styles.commerceMeta}>{commerce.categorie}</Text>
        {distance ? <><Text style={styles.point}>·</Text><Ionicons name="navigate-outline" size={13} color={C.doux} /><Text style={styles.commerceMeta}>{distance}</Text></> : null}
        {commerce.fraisLivraison != null ? <><Text style={styles.point}>·</Text><Ionicons name="bicycle-outline" size={14} color={C.doux} /><Text style={styles.commerceMeta}>{formatMontant(commerce.fraisLivraison)}</Text></> : null}
      </View>
    </View>
  </Pressionnable>;
}

/** Banniere quartier : placee apres la premiere carte, et masquee quand un groupe est deja ouvert pres de chez vous. */
function BanniereQuartier({ commerce, onOuvrir }: { commerce: Commerce; onOuvrir: () => void }) {
  return <Pressionnable onPress={onOuvrir} accessibilityRole="button"
    accessibilityLabel="Livraison de quartier : jusqu’à moins 50 pour cent sur la livraison avec vos voisins" style={styles.banniere}>
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={styles.banniereTitre}>Livraison de quartier</Text>
      <Text style={styles.banniereTexte}>Commandez avec vos voisins au même commerce : −40 % à deux, −50 % à trois, et la livraison est offerte au troisième.</Text>
      <View style={styles.banniereLien}><Text style={styles.banniereLienTexte} >Voir le commerce</Text><Ionicons name="arrow-forward" size={16} color="#FFFFFF" /></View>
    </View>
    <Voisins />
  </Pressionnable>;
}

/** Illustration de la banniere quartier : trois maisons reliees par le trajet d'un seul livreur. */
function Voisins() {
  return <Svg width={112} height={92} viewBox="0 0 112 92">
    <Path d="M14 70 C 34 40, 50 82, 66 52 S 96 40, 100 26" stroke="#FFFFFF" strokeWidth={2.4} strokeDasharray="5 5" fill="none" strokeLinecap="round" />
    {[[6, 58, '#F2B233'], [52, 40, '#FFFFFF'], [88, 14, '#9BD36A']].map(([x, y, c]) => <Svg key={String(x)} x={Number(x)} y={Number(y)} width={26} height={30} viewBox="0 0 26 30">
      <Path d="M2 13 13 3l11 10v15H2z" fill={String(c)} stroke="#2A2420" strokeWidth={2} strokeLinejoin="round" />
      <Rect x="10" y="18" width="6" height="10" rx="1.5" fill="#2A2420" />
    </Svg>)}
    <Circle cx="66" cy="52" r="7" fill="#2A2420" /><Circle cx="66" cy="52" r="3" fill="#F2B233" />
  </Svg>;
}

const styles = StyleSheet.create({
  bienvenue: { flexGrow: 1, padding: 20, gap: 18, paddingBottom: 120 },
  bienvenueSalut: { fontFamily: F.titre, fontSize: 32, color: C.encre, letterSpacing: -0.6 },
  carteLocalisation: { backgroundColor: '#FFF6DE', borderRadius: 32, padding: 22, gap: 14 },
  localisationIcone: { width: 72, height: 72, borderRadius: 22, backgroundColor: '#1A73E8', alignItems: 'center', justifyContent: 'center' },
  localisationTitre: { fontFamily: F.titre, fontSize: 26, color: C.encre, letterSpacing: -0.4 },
  localisationTexte: { fontSize: 15, color: '#5C5446', lineHeight: 22 },
  avantages: { gap: 10, marginVertical: 4 },
  avantage: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avantageTexte: { fontSize: 15, color: C.encre, fontWeight: '600' },
  demo: { gap: 8, marginTop: 6, paddingTop: 12, borderTopWidth: 1, borderColor: '#F0E2BC' },
  demoTitre: { fontSize: 12, fontWeight: '800', color: C.ambreFonce, textTransform: 'uppercase', letterSpacing: 0.5 },
  demoChoix: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#FFFFFF' },
  demoTexte: { flex: 1, color: C.encre, fontWeight: '600' },
  entete: { backgroundColor: C.ambre, paddingHorizontal: 16, paddingBottom: 6, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  pastilleAdresse: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', maxWidth: '88%', backgroundColor: '#FFF4D6', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, marginBottom: 18,
    shadowColor: '#7A5200', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  pastilleTexte: { fontFamily: F.fort, fontSize: 16, color: C.encre, flexShrink: 1 },
  question: { fontFamily: F.titre, fontSize: 30, lineHeight: 34, color: C.encre, letterSpacing: -0.6, marginTop: 2, marginBottom: 14 },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 16, height: 54,
    shadowColor: '#7A5200', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  rechercheChamp: { flex: 1, fontSize: 16, color: C.encre },
  categories: { gap: 12, paddingTop: 20, paddingBottom: 18, paddingRight: 8 },
  categorie: { alignItems: 'center', width: 90 },
  bulle: { width: 86, height: 86, borderRadius: 43, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFE7A6',
    shadowColor: '#7A5200', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  bulleActive: { borderColor: C.encre },
  etiquetteCategorie: { marginTop: -12, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1.5, borderColor: '#F0D58A' },
  categorieTexte: { fontFamily: F.fort, fontSize: 12.5, color: C.encre },
  enCours: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 16, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 20, backgroundColor: C.encre },
  enCoursIcone: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.ambre, alignItems: 'center', justifyContent: 'center' },
  enCoursTitre: { color: '#FFFFFF', fontFamily: F.fort, fontSize: 15 },
  enCoursLien: { color: C.ambre, fontFamily: F.titre, fontSize: 15 },
  banniere: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 16, marginTop: 2, marginBottom: 20, padding: 18, borderRadius: 26, backgroundColor: '#5B2BC2', overflow: 'hidden' },
  banniereTitre: { fontFamily: F.titre, fontSize: 22, color: '#FFFFFF', letterSpacing: -0.3 },
  banniereTexte: { fontSize: 13.5, lineHeight: 19, color: '#E6DCFF' },
  banniereLien: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  banniereLienTexte: { fontFamily: F.fort, color: '#FFFFFF', fontSize: 14 },
  sectionLigne: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 14, marginBottom: 10 },
  section: { fontFamily: F.titre, fontSize: 24, color: C.encre, letterSpacing: -0.5 },
  sectionCompte: { fontSize: 13, fontWeight: '700', color: C.doux },
  commerce: { marginHorizontal: 16, marginBottom: 18 },
  ruban: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#5B2BC2', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  rubanTexte: { color: '#FFFFFF', fontFamily: F.fort, fontSize: 12 },
  logo: { position: 'absolute', left: 14, bottom: -18, borderWidth: 3, borderColor: C.fond },
  commerceCorps: { paddingTop: 24, paddingHorizontal: 4, gap: 4 },
  commerceNom: { fontFamily: F.titre, fontSize: 19, color: C.encre, letterSpacing: -0.2 },
  commerceLigne: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  commerceMeta: { fontSize: 13.5, color: C.doux },
  point: { color: C.doux, marginHorizontal: 2 },
  vide: { alignItems: 'center', gap: 8, padding: 30 },
  videTitre: { fontFamily: F.titre, fontSize: 20, color: C.encre },
  videTexte: { fontSize: 14, color: C.doux, textAlign: 'center', lineHeight: 20, marginBottom: 8 },
});
