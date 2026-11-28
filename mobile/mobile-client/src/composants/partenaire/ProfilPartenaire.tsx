import Ionicons from '@expo/vector-icons/Ionicons';
import { Bouton, MessageErreur, Pressionnable, api, useAuth } from '@fleetpulse/shared';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CouvertureCommerce, VignetteCommerce } from '../client/ui';
import { CP, ErreurPartenaire, EtatPartenaire, FP, SquelettePartenaire, useRessourcePartenaire } from './InterfacePartenaire';
import { ModalImportImage } from './ModalImportImage';
import { PanneauBoutique } from './PanneauBoutique';
import { LANGUES_PARTENAIRE } from './PreferencesPartenaire';
import { ReglagesAlertes } from './ReglagesAlertes';

const SEMAINE = [
  { n: 1, court: 'Lun', long: 'Lundi' },
  { n: 2, court: 'Mar', long: 'Mardi' },
  { n: 3, court: 'Mer', long: 'Mercredi' },
  { n: 4, court: 'Jeu', long: 'Jeudi' },
  { n: 5, court: 'Ven', long: 'Vendredi' },
  { n: 6, court: 'Sam', long: 'Samedi' },
  { n: 7, court: 'Dim', long: 'Dimanche' },
];

export default function ProfilPartenaire() {
  const insets = useSafeAreaInsets();
  const { profil, logout } = useAuth();
  const lire = useCallback(async () => ({ commerce: await api.commerce(), boutique: await api.boutique() }), []);
  const r = useRessourcePartenaire(lire);
  const commerce = r.donnees?.commerce;
  const horaires = r.donnees?.boutique.horaires;
  const [cibleMedia, setCibleMedia] = useState<'logo' | 'couverture' | null>(null);
  const [erreurVitrine, setErreurVitrine] = useState<string | null>(null);
  const [messageVitrine, setMessageVitrine] = useState('');

  async function enregistrerVisuel(cible: 'logo' | 'couverture', url: string) {
    setErreurVitrine(null);
    try {
      const maj = await api.modifierVitrine(cible === 'logo' ? { logoUrl: url } : { couvertureUrl: url });
      r.setDonnees(avant => (avant ? { ...avant, commerce: maj } : null));
      setMessageVitrine(
        url
          ? `${cible === 'logo' ? 'Logo' : 'Couverture'} mis à jour côté clients.`
          : `Illustration par défaut rétablie pour ${cible === 'logo' ? 'le logo' : 'la couverture'}.`,
      );
    } catch (e) {
      setErreurVitrine(e instanceof Error ? e.message : 'Mise à jour de la vitrine impossible.');
      throw e;
    }
  }

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={[styles.contenu, { paddingBottom: 124 }]}
        refreshControl={
          <RefreshControl
            refreshing={r.chargement && !!r.donnees}
            onRefresh={() => void r.charger()}
            tintColor={CP.ambreFonce}
          />
        }
      >
        {/* Vitrine éditable : logo et couverture réels (ou repli illustré automatique) */}
        {commerce ? (
          <View>
            <View>
              <CouvertureCommerce commerce={commerce} hauteur={176 + insets.top} arrondi={0} />
              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel="Modifier la photo de couverture"
                onPress={() => setCibleMedia('couverture')}
                style={[styles.boutonCouverture, { top: insets.top + 10 }]}
              >
                <Ionicons name="camera" size={16} color={CP.encre} />
                <Text style={styles.boutonCouvertureTexte}>
                  {commerce.couvertureUrl ? 'Changer la couverture' : 'Ajouter une couverture'}
                </Text>
              </Pressionnable>
            </View>

            <View style={styles.enteteVitrine}>
              <View style={styles.ligneLogoActions}>
                <Pressionnable
                  accessibilityRole="button"
                  accessibilityLabel="Modifier le logo du commerce"
                  onPress={() => setCibleMedia('logo')}
                  style={styles.logoConteneur}
                >
                  <VignetteCommerce commerce={commerce} taille={76} style={styles.logo} />
                  <View style={styles.badgeCameraLogo}>
                    <Ionicons name="camera" size={14} color="#FFFFFF" />
                  </View>
                </Pressionnable>

                <Pressionnable
                  accessibilityRole="button"
                  accessibilityLabel="Personnaliser le logo"
                  onPress={() => setCibleMedia('logo')}
                  style={styles.puceLogo}
                >
                  <Ionicons name="image-outline" size={15} color={CP.ambreFonce} />
                  <Text style={styles.puceLogoTexte}>
                    {commerce.logoUrl ? 'Modifier le logo' : 'Ajouter votre logo'}
                  </Text>
                </Pressionnable>
              </View>

              <Text accessibilityRole="header" style={styles.nomCommerce}>{commerce.nomCommerce}</Text>
              <Text style={styles.metaCommerce}>
                {[commerce.categorie, commerce.zoneNom ?? 'Zone à rattacher'].filter(Boolean).join(' · ')}
              </Text>
              <View style={styles.adresseLigne}>
                <Ionicons name="location-outline" size={15} color={CP.doux} />
                <Text style={styles.adresseTexte}>{commerce.adresse}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16, paddingTop: insets.top + 16 }}>
            <Text accessibilityRole="header" style={styles.nomCommerce}>Ma boutique</Text>
            {r.chargement ? <SquelettePartenaire /> : null}
          </View>
        )}

        <View style={styles.corps}>
          <ErreurPartenaire message={r.erreur} horsConnexion={r.horsConnexion} reessayer={() => void r.charger()} />
          <MessageErreur message={erreurVitrine} />

          {messageVitrine ? (
            <View accessibilityLiveRegion="polite" style={styles.banniereSucces}>
              <Ionicons name="checkmark-circle" size={18} color={CP.vert} />
              <Text style={styles.banniereSuccesTexte}>{messageVitrine}</Text>
            </View>
          ) : null}

          <PanneauBoutique />

          <View style={styles.carte}>
            <View style={styles.carteEntete}>
              <View style={styles.iconeDisque}>
                <Ionicons name="time-outline" size={20} color={CP.ambreFonce} />
              </View>
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={styles.carteTitre}>Horaires de service</Text>
                <Text style={styles.carteSous}>Heure de Tunis</Text>
              </View>
              {horaires?.ouverture && horaires.fermeture ? (
                <View style={styles.plageBadge}>
                  <Text style={styles.plageTexte}>
                    {horaires.ouverture.slice(0, 5)} – {horaires.fermeture.slice(0, 5)}
                  </Text>
                </View>
              ) : null}
            </View>

            {horaires?.ouverture && horaires.fermeture && horaires.jours.length ? (
              <>
                <View style={styles.joursGrille} accessibilityLabel={horaires.jours.map(j => SEMAINE.find(s => s.n === j)?.long).join(', ')}>
                  {SEMAINE.map(j => {
                    const ouvert = horaires.jours.includes(j.n);
                    return (
                      <View key={j.n} style={[styles.jourPilule, ouvert ? styles.jourOuvert : styles.jourFerme]}>
                        <Text style={[styles.jourTexte, ouvert ? { color: CP.encre } : { color: CP.doux }]}>{j.court}</Text>
                      </View>
                    );
                  })}
                </View>
                <Text style={styles.noteHoraires}>Pour ajuster vos horaires d’ouverture, contactez votre responsable.</Text>
              </>
            ) : (
              <EtatPartenaire
                icone="time-outline"
                titre="Horaires non renseignés"
                texte="Votre responsable peut configurer vos jours et heures d’ouverture."
                action={<Bouton titre="Actualiser" variante="secondaire" onPress={() => void r.charger()} />}
              />
            )}
          </View>

          <ReglagesAlertes />

          <View style={styles.carte}>
            <Text accessibilityRole="header" style={styles.carteTitre}>Compte partenaire</Text>
            <View style={styles.ligneInfo}>
              <Ionicons name="person-outline" size={18} color={CP.doux} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoValeur}>{profil?.prenom} {profil?.nom}</Text>
                <Text style={styles.carteSous}>{profil?.email}{profil?.telephone ? ` · ${profil.telephone}` : ''}</Text>
              </View>
            </View>
            <View style={[styles.ligneInfo, styles.ligneSep]}>
              <Ionicons name="globe-outline" size={18} color={CP.doux} />
              <Text style={[styles.infoValeur, { flex: 1 }]}>Langue de l’application</Text>
              <Text style={styles.langueValeur}>{LANGUES_PARTENAIRE.fr.libelle}</Text>
            </View>
          </View>

          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel="Se déconnecter"
            onPress={() => void logout()}
            style={styles.boutonDeconnexion}
          >
            <Ionicons name="log-out-outline" size={20} color={CP.erreur} />
            <Text style={styles.deconnexionTexte}>Se déconnecter</Text>
          </Pressionnable>
        </View>
      </ScrollView>

      {commerce ? (
        <ModalImportImage
          visible={cibleMedia !== null}
          titre={cibleMedia === 'logo' ? 'Logo de votre commerce' : 'Photo de couverture'}
          actuelle={cibleMedia === 'logo' ? commerce.logoUrl : commerce.couvertureUrl}
          format={cibleMedia === 'couverture' ? 'banniere' : 'carre'}
          onChoisir={url => (cibleMedia ? enregistrerVisuel(cibleMedia, url) : undefined)}
          onFermer={() => setCibleMedia(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: CP.fond },
  contenu: { flexGrow: 1 },
  boutonCouverture: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 13,
    minHeight: 38,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  boutonCouvertureTexte: { fontFamily: FP.fort, fontSize: 12.5, color: CP.encre },
  enteteVitrine: {
    backgroundColor: CP.surface,
    marginTop: -24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  ligneLogoActions: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 8 },
  logoConteneur: { marginTop: -38 },
  logo: { borderWidth: 4, borderColor: CP.surface },
  badgeCameraLogo: {
    position: 'absolute',
    left: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: CP.encre,
    borderWidth: 2,
    borderColor: CP.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puceLogo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CP.ambreClair,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 999,
    marginTop: 10,
  },
  puceLogoTexte: { fontFamily: FP.fort, fontSize: 12.5, color: CP.ambreFonce },
  nomCommerce: { fontFamily: FP.titre, fontSize: 25, color: CP.encre, letterSpacing: -0.5 },
  metaCommerce: { fontSize: 14, color: CP.ambreFonce, fontWeight: '700', marginTop: 2 },
  adresseLigne: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  adresseTexte: { fontSize: 13.5, color: CP.doux, flex: 1 },
  corps: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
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
  carte: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 14 },
  carteEntete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconeDisque: { width: 40, height: 40, borderRadius: 14, backgroundColor: CP.ambreClair, alignItems: 'center', justifyContent: 'center' },
  carteTitre: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, letterSpacing: -0.2 },
  carteSous: { fontSize: 12.5, color: CP.doux, marginTop: 1 },
  plageBadge: { backgroundColor: CP.ambreClair, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  plageTexte: { fontFamily: FP.fort, fontSize: 13.5, color: CP.encre, fontVariant: ['tabular-nums'] },
  joursGrille: { flexDirection: 'row', gap: 6 },
  jourPilule: { flex: 1, minHeight: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  jourOuvert: { backgroundColor: CP.ambreClair, borderWidth: 1, borderColor: CP.ambre },
  jourFerme: { backgroundColor: CP.fond },
  jourTexte: { fontFamily: FP.fort, fontSize: 12 },
  noteHoraires: { fontSize: 12.5, color: CP.doux },
  ligneInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ligneSep: { borderTopWidth: 1, borderTopColor: CP.ligne, paddingTop: 12 },
  infoValeur: { fontFamily: FP.fort, fontSize: 15, color: CP.encre },
  langueValeur: { fontSize: 14, fontWeight: '700', color: CP.ambreFonce },
  boutonDeconnexion: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: CP.surface,
    borderWidth: 1,
    borderColor: CP.ligne,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deconnexionTexte: { fontFamily: FP.fort, fontSize: 15, color: CP.erreur },
});
