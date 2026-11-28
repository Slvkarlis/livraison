import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Bouton,
  EntreeAnimee,
  MessageErreur,
  Pressionnable,
  api,
  formatMontant,
  nombreSaisi,
  verifierProduit,
  type Produit,
} from '@fleetpulse/shared';
import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VisuelProduit } from '../client/ui';
import {
  ActionPrincipale,
  CP,
  ErreurPartenaire,
  EtatPartenaire,
  FP,
  SquelettePartenaire,
  useRessourcePartenaire,
} from './InterfacePartenaire';
import { InterrupteurPartenaire } from './InterrupteurPartenaire';
import { ModalImportImage } from './ModalImportImage';
import { Puce } from './Puce';

type Filtre = 'tous' | 'disponibles' | 'rupture';

export default function CataloguePartenaire() {
  const insets = useSafeAreaInsets();
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const [edition, setEdition] = useState<Produit | 'nouveau' | null>(null);
  const [message, setMessage] = useState('');
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [occupes, setOccupes] = useState<Set<number>>(new Set());
  const [annulable, setAnnulable] = useState<Produit | null>(null);
  const enCours = useRef(new Map<number, Produit>());

  const lire = useCallback(async () => (await api.mesProduits()).map(p => enCours.current.get(p.id) ?? p), []);
  const r = useRessourcePartenaire(lire);
  const produits = r.donnees ?? [];
  const nbDisponibles = produits.filter(p => p.disponible).length;
  const nbRupture = produits.length - nbDisponibles;

  const visibles = produits.filter(
    p =>
      (filtre === 'tous' || p.disponible === (filtre === 'disponibles')) &&
      p.nom.toLocaleLowerCase('fr').includes(recherche.trim().toLocaleLowerCase('fr')),
  );

  async function disponibilite(produit: Produit, valeur: boolean, annulation = false) {
    if (enCours.current.has(produit.id)) return;
    const optimiste = { ...produit, disponible: valeur };
    enCours.current.set(produit.id, optimiste);
    setOccupes(new Set(enCours.current.keys()));
    setErreurAction(null);
    setMessage('');
    r.setDonnees(avant => avant?.map(p => (p.id === produit.id ? optimiste : p)) ?? null);
    void Haptics.selectionAsync().catch(() => {});
    try {
      const maj = await api.sauverProduit(produit.id, {
        nom: produit.nom,
        prix: produit.prix,
        disponible: valeur,
        imageUrl: produit.imageUrl ?? undefined,
      });
      r.setDonnees(avant => avant?.map(p => (p.id === produit.id ? maj : p)) ?? null);
      setAnnulable(annulation ? null : produit);
      setMessage(`${produit.nom} : ${valeur ? 'disponible' : 'rupture de stock'}.`);
    } catch (e) {
      r.setDonnees(avant => avant?.map(p => (p.id === produit.id ? produit : p)) ?? null);
      setErreurAction(`${e instanceof Error ? e.message : 'Modification impossible.'} La disponibilité précédente est rétablie.`);
    } finally {
      enCours.current.delete(produit.id);
      setOccupes(new Set(enCours.current.keys()));
    }
  }

  return (
    <View style={[styles.page, { paddingTop: insets.top + 12 }]}>
      <FlatList
        data={visibles}
        keyExtractor={p => String(p.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.liste}
        refreshControl={
          <RefreshControl
            refreshing={r.chargement && !!r.donnees}
            onRefresh={() => void r.charger()}
            tintColor={CP.ambreFonce}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 6 }}>
            <View style={styles.enteteLigne}>
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={styles.titre}>Catalogue</Text>
                <Text style={styles.sousTitre}>
                  {r.donnees ? `${nbDisponibles} disponible${nbDisponibles > 1 ? 's' : ''} sur ${produits.length}` : 'Chargement…'}
                </Text>
              </View>
              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel="Nouveau produit"
                onPress={() => setEdition('nouveau')}
                style={styles.boutonAjouter}
              >
                <Ionicons name="add" size={20} color="#FFFFFF" />
                <Text style={styles.boutonAjouterTexte}>Ajouter</Text>
              </Pressionnable>
            </View>

            <View style={styles.recherche}>
              <Ionicons name="search" size={19} color={CP.doux} />
              <TextInput
                value={recherche}
                onChangeText={setRecherche}
                placeholder="Rechercher un produit…"
                placeholderTextColor="#8A8E95"
                style={styles.rechercheChamp}
                accessibilityLabel="Rechercher un produit"
                returnKeyType="search"
              />
              {recherche ? (
                <Pressionnable
                  accessibilityRole="button"
                  accessibilityLabel="Effacer la recherche"
                  onPress={() => setRecherche('')}
                  style={{ padding: 4 }}
                >
                  <Ionicons name="close-circle" size={19} color={CP.doux} />
                </Pressionnable>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Puce libelle="Tous" compteur={produits.length} actif={filtre === 'tous'} onPress={() => setFiltre('tous')} />
              <Puce libelle="Disponibles" compteur={nbDisponibles} actif={filtre === 'disponibles'} onPress={() => setFiltre('disponibles')} />
              <Puce libelle="En rupture" compteur={nbRupture} actif={filtre === 'rupture'} onPress={() => setFiltre('rupture')} />
            </ScrollView>

            <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />
            <MessageErreur message={erreurAction} />

            {message ? (
              <View style={styles.toast}>
                <Ionicons name="checkmark-circle" size={18} color={CP.ambre} />
                <Text accessibilityLiveRegion="polite" style={styles.toastTexte} numberOfLines={2}>
                  {message}
                </Text>
                {annulable ? (
                  <Pressionnable
                    accessibilityRole="button"
                    accessibilityLabel="Annuler la modification"
                    disabled={occupes.has(annulable.id)}
                    onPress={() => {
                      const actuel = produits.find(p => p.id === annulable.id);
                      if (actuel) void disponibilite(actuel, annulable.disponible, true);
                    }}
                    style={styles.toastAnnuler}
                  >
                    <Text style={styles.toastAnnulerTexte}>Annuler</Text>
                  </Pressionnable>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={
          !r.donnees && r.chargement ? (
            <SquelettePartenaire />
          ) : !r.erreur ? (
            <EtatPartenaire
              icone="search-outline"
              titre={produits.length ? 'Aucun résultat' : 'Votre première vitrine'}
              texte={
                produits.length
                  ? 'Essayez un autre nom ou affichez tous vos produits.'
                  : 'Ajoutez un premier produit avec sa photo pour commencer à recevoir des commandes.'
              }
              action={
                <Bouton
                  titre={produits.length ? 'Effacer les filtres' : 'Nouveau produit'}
                  onPress={() => {
                    if (produits.length) {
                      setRecherche('');
                      setFiltre('tous');
                    } else {
                      setEdition('nouveau');
                    }
                  }}
                />
              }
            />
          ) : undefined
        }
        renderItem={({ item: p, index }) => {
          const occupe = occupes.has(p.id);
          return (
            <EntreeAnimee rang={Math.min(index, 8)}>
              <View style={[styles.ligneProduit, !p.disponible && styles.ligneRupture]}>
                <Pressionnable
                  accessibilityRole="button"
                  accessibilityLabel={`Modifier ${p.nom}`}
                  disabled={occupe}
                  onPress={() => setEdition(p)}
                  style={styles.produitCliquable}
                >
                  <VisuelProduit
                    produit={p}
                    taille={58}
                    arrondi={16}
                    fond={p.disponible ? CP.ambreClair : CP.fond}
                    style={!p.disponible ? { opacity: 0.65 } : undefined}
                  />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.nomProduit, !p.disponible && { color: CP.doux }]} numberOfLines={2}>
                      {p.nom}
                    </Text>
                    <View style={styles.metaLigne}>
                      <Text style={styles.prixProduit}>{formatMontant(p.prix)}</Text>
                      <Text style={styles.pointSep}>·</Text>
                      <Text style={[styles.statutProduit, { color: p.disponible ? CP.vert : CP.erreur }]}>
                        {p.disponible ? 'Disponible' : 'Rupture'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.iconeEditer}>
                    <Ionicons name="create-outline" size={18} color={CP.doux} />
                  </View>
                </Pressionnable>

                <View style={styles.separateurVertical} />

                <InterrupteurPartenaire
                  libelle={`Disponible : ${p.nom}`}
                  valeur={p.disponible}
                  desactive={occupe}
                  onChanger={valeur => void disponibilite(p, valeur)}
                />
              </View>
            </EntreeAnimee>
          );
        }}
      />

      {edition ? (
        <FormulaireProduit
          produit={edition === 'nouveau' ? null : edition}
          fermer={() => setEdition(null)}
          enregistrer={produit => {
            r.setDonnees(avant =>
              avant
                ? avant.some(p => p.id === produit.id)
                  ? avant.map(p => (p.id === produit.id ? produit : p))
                  : [...avant, produit]
                : [produit],
            );
            setEdition(null);
            setAnnulable(null);
            setMessage('Produit enregistré.');
          }}
        />
      ) : null}
    </View>
  );
}

function FormulaireProduit({
  produit,
  fermer,
  enregistrer,
}: {
  produit: Produit | null;
  fermer: () => void;
  enregistrer: (produit: Produit) => void;
}) {
  const marges = useSafeAreaInsets();
  const [nom, setNom] = useState(produit?.nom ?? '');
  const [prix, setPrix] = useState(produit ? produit.prix.toFixed(3).replace('.', ',') : '');
  const [disponible, setDisponible] = useState(produit?.disponible ?? true);
  const [imageUrl, setImageUrl] = useState<string>(produit?.imageUrl ?? '');
  const [focusChamp, setFocusChamp] = useState<'nom' | 'prix' | null>(null);
  const [importOuvert, setImportOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [validation, setValidation] = useState(false);
  const verrou = useRef(false);

  const erreurNom =
    (validation || nom.length > 0) && (!nom.trim() || nom.trim().length > 120)
      ? 'Saisissez un nom de 1 à 120 caractères.'
      : undefined;
  const erreurPrix =
    (validation || prix.length > 0) && verifierProduit(nom.trim() || 'Produit', prix)
      ? 'Prix positif, 3 décimales maximum, jusqu’à 100000 DT.'
      : undefined;

  function ajusterPrix(delta: number) {
    const actuel = Number.isFinite(nombreSaisi(prix)) && prix.trim() ? nombreSaisi(prix) : 0;
    const suivant = Math.max(0.5, Math.round((actuel + delta) * 1000) / 1000);
    setPrix(suivant.toFixed(3).replace('.', ','));
    setErreur(null);
  }

  async function sauver() {
    if (verrou.current) return;
    setValidation(true);
    const invalide = verifierProduit(nom, prix);
    if (invalide) { setErreur(invalide); return; }
    verrou.current = true;
    setEnvoi(true);
    setErreur(null);
    try {
      const maj = await api.sauverProduit(produit?.id ?? null, {
        nom: nom.trim(),
        prix: nombreSaisi(prix),
        disponible,
        imageUrl,
      });
      enregistrer(maj);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Enregistrement impossible. Votre saisie est conservée.');
    } finally {
      verrou.current = false;
      setEnvoi(false);
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => { if (!envoi) fermer(); }}>
      <KeyboardAvoidingView style={styles.voile} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fermer le formulaire"
          disabled={envoi}
          onPress={fermer}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[styles.feuille, { paddingBottom: Math.max(marges.bottom, 20) + 8 }]}
          accessibilityViewIsModal
          onAccessibilityEscape={() => { if (!envoi) fermer(); }}
        >
          <View style={styles.feuilleEntete}>
            <Text accessibilityRole="header" style={styles.feuilleTitre}>
              {produit ? 'Modifier le produit' : 'Nouveau produit'}
            </Text>
            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel="Annuler"
              disabled={envoi}
              onPress={fermer}
              style={styles.boutonFermer}
            >
              <Ionicons name="close" size={20} color={CP.encre} />
            </Pressionnable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
            {/* Sélecteur visuel : photo réelle du plat ou illustration automatique */}
            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel={imageUrl ? 'Modifier la photo du produit' : 'Ajouter une photo au produit'}
              disabled={envoi}
              onPress={() => setImportOuvert(true)}
              style={styles.blocPhoto}
            >
              <VisuelProduit produit={{ nom: nom || 'Plat', imageUrl }} taille={68} arrondi={18} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.photoTitre}>
                  {imageUrl ? 'Photo personnalisée active' : 'Ajouter une photo du produit'}
                </Text>
                <Text style={styles.feuilleSous}>
                  {imageUrl
                    ? 'Touchez pour remplacer ou revenir à l’illustration'
                    : 'Facultatif : sans photo, l’illustration s’adapte au nom'}
                </Text>
              </View>
              <View style={styles.puceCamera}>
                <Ionicons name="camera" size={16} color={CP.encre} />
                <Text style={styles.puceCameraTexte}>{imageUrl ? 'Changer' : 'Photo'}</Text>
              </View>
            </Pressionnable>

            {/* Champ Nom du produit soigné (clair, icône et compteur) */}
            <View style={{ gap: 6 }}>
              <View style={styles.champEnteteLigne}>
                <Text style={styles.champTitre}>Nom du produit</Text>
                <Text style={styles.champCompteur}>{nom.trim().length}/120</Text>
              </View>
              <View
                style={[
                  styles.champCadre,
                  focusChamp === 'nom' && styles.champCadreFocus,
                  erreurNom ? styles.champCadreErreur : null,
                ]}
              >
                <Ionicons name="restaurant-outline" size={18} color={focusChamp === 'nom' ? CP.ambreFonce : CP.doux} />
                <TextInput
                  accessibilityLabel="Nom du produit"
                  value={nom}
                  onChangeText={texte => { setNom(texte); setErreur(null); }}
                  onFocus={() => setFocusChamp('nom')}
                  onBlur={() => setFocusChamp(c => (c === 'nom' ? null : c))}
                  maxLength={120}
                  editable={!envoi}
                  autoFocus
                  returnKeyType="next"
                  placeholder="Ex. Couscous royal, Citronnade…"
                  placeholderTextColor="#9A9EA6"
                  style={styles.champTexte}
                />
                {nom ? (
                  <Pressionnable accessibilityRole="button" accessibilityLabel="Effacer le nom" onPress={() => setNom('')} style={{ padding: 4 }}>
                    <Ionicons name="close-circle" size={18} color={CP.doux} />
                  </Pressionnable>
                ) : null}
              </View>
              {erreurNom ? <Text style={styles.champTexteErreur}>{erreurNom}</Text> : null}
            </View>

            {/* Champ Prix en DT avec badge devise intégré et ajustement rapide */}
            <View style={{ gap: 8 }}>
              <Text style={styles.champTitre}>Tarif unitaire</Text>
              <View
                style={[
                  styles.champCadre,
                  focusChamp === 'prix' && styles.champCadreFocus,
                  erreurPrix ? styles.champCadreErreur : null,
                ]}
              >
                <Ionicons name="pricetag-outline" size={18} color={focusChamp === 'prix' ? CP.ambreFonce : CP.doux} />
                <TextInput
                  accessibilityLabel="Prix en DT"
                  value={prix}
                  onChangeText={texte => { setPrix(texte); setErreur(null); }}
                  onFocus={() => setFocusChamp('prix')}
                  onBlur={() => setFocusChamp(c => (c === 'prix' ? null : c))}
                  keyboardType="decimal-pad"
                  maxLength={12}
                  editable={!envoi}
                  placeholder="12,500"
                  placeholderTextColor="#9A9EA6"
                  style={styles.champPrixTexte}
                />
                <View style={styles.badgeDevise}>
                  <Text style={styles.badgeDeviseTexte}>DT</Text>
                </View>
              </View>
              <View style={styles.pasPrixLigne}>
                {([-1, -0.5, 0.5, 1] as const).map(d => (
                  <Pressionnable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={`${d > 0 ? 'Ajouter' : 'Retirer'} ${Math.abs(d)} DT`}
                    disabled={envoi}
                    onPress={() => ajusterPrix(d)}
                    style={styles.pasPrixPuce}
                  >
                    <Text style={styles.pasPrixTexte}>{d > 0 ? `+${d.toLocaleString('fr-FR')}` : d.toLocaleString('fr-FR')} DT</Text>
                  </Pressionnable>
                ))}
              </View>
              {erreurPrix ? <Text style={styles.champTexteErreur}>{erreurPrix}</Text> : null}
            </View>

            <View style={styles.ligneDispoForm}>
              <View style={{ flex: 1 }}>
                <Text style={styles.dispoTitre}>Disponible à la commande</Text>
                <Text style={styles.feuilleSous}>Désactivez temporairement en cas de rupture</Text>
              </View>
              <InterrupteurPartenaire
                libelle="Disponible à la commande"
                valeur={disponible}
                onChanger={setDisponible}
                desactive={envoi}
              />
            </View>

            <MessageErreur message={erreur} />
            <ActionPrincipale titre="Enregistrer le produit" icone="checkmark-circle" chargement={envoi} onPress={() => void sauver()} />
          </ScrollView>

          <ModalImportImage
            visible={importOuvert}
            titre="Photo du produit"
            actuelle={imageUrl || null}
            format="carre"
            onChoisir={url => setImageUrl(url)}
            onFermer={() => setImportOuvert(false)}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: CP.fond },
  liste: { paddingHorizontal: 16, paddingBottom: 120 },
  enteteLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titre: { fontFamily: FP.titre, fontSize: 28, color: CP.encre, letterSpacing: -0.6 },
  sousTitre: { fontSize: 13.5, color: CP.doux, marginTop: 2 },
  boutonAjouter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: CP.vert,
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: 999,
  },
  boutonAjouterTexte: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 14 },
  recherche: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CP.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 50,
    borderWidth: 1,
    borderColor: CP.ligne,
  },
  rechercheChamp: { flex: 1, fontSize: 15, color: CP.encre, paddingVertical: 10 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CP.encre,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  toastTexte: { flex: 1, color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' },
  toastAnnuler: { backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 12, minHeight: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  toastAnnulerTexte: { color: CP.ambre, fontFamily: FP.fort, fontSize: 13 },
  ligneProduit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CP.surface,
    borderRadius: 20,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 10,
    gap: 8,
  },
  ligneRupture: { backgroundColor: '#FAF9F6' },
  produitCliquable: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  nomProduit: { fontFamily: FP.fort, fontSize: 16, color: CP.encre },
  metaLigne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prixProduit: { fontSize: 14, fontWeight: '800', color: CP.encre, fontVariant: ['tabular-nums'] },
  pointSep: { fontSize: 13, color: CP.doux },
  statutProduit: { fontSize: 12.5, fontWeight: '700' },
  iconeEditer: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  separateurVertical: { width: 1, height: 34, backgroundColor: CP.ligne },
  voile: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(21,23,26,0.45)' },
  feuille: {
    backgroundColor: CP.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 16,
    maxHeight: '90%',
  },
  feuilleEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  feuilleTitre: { fontFamily: FP.titre, fontSize: 21, color: CP.encre, letterSpacing: -0.3 },
  feuilleSous: { fontSize: 12.5, color: CP.doux, lineHeight: 18 },
  boutonFermer: { width: 40, height: 40, borderRadius: 20, backgroundColor: CP.fond, alignItems: 'center', justifyContent: 'center' },
  blocPhoto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 20,
    backgroundColor: CP.fond,
    borderWidth: 1,
    borderColor: CP.ligne,
  },
  photoTitre: { fontFamily: FP.fort, fontSize: 14.5, color: CP.encre },
  puceCamera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: CP.ambre,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 999,
  },
  puceCameraTexte: { fontFamily: FP.fort, fontSize: 12.5, color: CP.encre },
  champEnteteLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  champTitre: { fontFamily: FP.fort, fontSize: 13.5, color: CP.encre },
  champCompteur: { fontSize: 12, color: CP.doux, fontVariant: ['tabular-nums'] },
  champCadre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CP.fond,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: CP.ligne,
    paddingLeft: 14,
    paddingRight: 10,
    minHeight: 54,
  },
  champCadreFocus: {
    backgroundColor: CP.surface,
    borderColor: CP.ambre,
  },
  champCadreErreur: {
    borderColor: CP.erreur,
    backgroundColor: '#FFF9F8',
  },
  champTexte: { flex: 1, fontSize: 16, fontWeight: '600', color: CP.encre, paddingVertical: 12 },
  champPrixTexte: { flex: 1, fontFamily: FP.titre, fontSize: 20, color: CP.encre, paddingVertical: 10, fontVariant: ['tabular-nums'] },
  badgeDevise: {
    backgroundColor: CP.ambreClair,
    borderWidth: 1,
    borderColor: CP.ambre,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  badgeDeviseTexte: { fontFamily: FP.fort, fontSize: 13.5, color: CP.ambreFonce },
  pasPrixLigne: { flexDirection: 'row', gap: 6 },
  pasPrixPuce: {
    flex: 1,
    minHeight: 36,
    borderRadius: 12,
    backgroundColor: CP.fond,
    borderWidth: 1,
    borderColor: CP.ligne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasPrixTexte: { fontFamily: FP.fort, fontSize: 12, color: CP.encre, fontVariant: ['tabular-nums'] },
  champTexteErreur: { fontSize: 12.5, fontWeight: '600', color: CP.erreur },
  ligneDispoForm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: CP.fond,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  dispoTitre: { fontFamily: FP.fort, fontSize: 15, color: CP.encre },
});
