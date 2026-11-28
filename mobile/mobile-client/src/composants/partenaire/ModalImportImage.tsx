import Ionicons from '@expo/vector-icons/Ionicons';
import { Champ, MessageErreur, Pressionnable, api } from '@fleetpulse/shared';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { ActionPrincipale, CP, FP } from './InterfacePartenaire';
import { EST_WEB_FICHIER, choisirFichierImageWeb } from './importerFichierImage';

const PAGE_GALERIE_HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;font-family:sans-serif;background:#F5F4F0;display:flex;align-items:center;justify-content:center;height:100vh;">
<label style="background:#1F7A4D;color:#fff;padding:14px 22px;border-radius:999px;font-weight:700;font-size:15px;cursor:pointer;">
  Ouvrir la photothèque
  <input id="f" type="file" accept="image/*" style="display:none" />
</label>
<script>
document.getElementById('f').addEventListener('change', function(e) {
  var file = e.target.files && e.target.files[0];
  if (!file) return;
  var r = new FileReader();
  r.onload = function() {
    var img = new Image();
    img.onload = function() {
      var max = 900, ratio = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * ratio));
      c.height = Math.max(1, Math.round(img.height * ratio));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      window.ReactNativeWebView.postMessage(c.toDataURL('image/jpeg', 0.82));
    };
    img.src = r.result;
  };
  r.readAsDataURL(file);
});
</script></body></html>`;

export function ModalImportImage({
  visible,
  titre,
  actuelle,
  format = 'carre',
  onChoisir,
  onFermer,
}: {
  visible: boolean;
  titre: string;
  actuelle?: string | null;
  format?: 'carre' | 'banniere';
  onChoisir: (url: string) => Promise<void> | void;
  onFermer: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'menu' | 'camera' | 'galerie' | 'lien'>('menu');
  const [lien, setLien] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [face, setFace] = useState<'back' | 'front'>('back');
  const [permission, demanderPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  if (!visible) return null;

  const fermerTout = () => {
    if (envoi) return;
    setMode('menu');
    setErreur(null);
    onFermer();
  };

  async function televerserBase64(b64: string) {
    setEnvoi(true);
    setErreur(null);
    try {
      const { url } = await api.televerserMedia(b64);
      await onChoisir(url);
      setMode('menu');
      onFermer();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Téléversement impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  async function importerSurWeb() {
    setErreur(null);
    const dataUrl = await choisirFichierImageWeb(format === 'banniere' ? 1200 : 800);
    if (dataUrl) await televerserBase64(dataUrl);
  }

  async function ouvrirCamera() {
    setErreur(null);
    if (!permission?.granted) {
      const res = await demanderPermission();
      if (!res.granted) {
        setErreur('Autorisez l’appareil photo dans les réglages pour prendre une photo.');
        return;
      }
    }
    setMode('camera');
  }

  async function capturerPhoto() {
    if (!cameraRef.current || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.68, base64: true });
      if (!photo?.base64) throw new Error('Capture photo indisponible.');
      const { url } = await api.televerserMedia(photo.base64);
      await onChoisir(url);
      setMode('menu');
      onFermer();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Capture impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  async function appliquerLien() {
    const propre = lien.trim();
    if (!/^https?:\/\/\S+$/i.test(propre)) {
      setErreur('Saisissez un lien commençant par https://');
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      await onChoisir(propre);
      setLien('');
      setMode('menu');
      onFermer();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  async function retirerPhoto() {
    setEnvoi(true);
    setErreur(null);
    try {
      await onChoisir('');
      setMode('menu');
      onFermer();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Suppression impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  if (mode === 'camera' && Platform.OS !== 'web') {
    return (
      <Modal visible animationType="slide" onRequestClose={() => setMode('menu')}>
        <View style={styles.cameraPage}>
          <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={face} />
          <View style={[styles.cameraSurcouche, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 24) }]}>
            <View style={styles.cameraHaut}>
              <Pressionnable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => setMode('menu')} style={styles.boutonCameraRond}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressionnable>
              <Text style={styles.cameraTitre}>{titre}</Text>
              <Pressionnable accessibilityRole="button" accessibilityLabel="Changer de caméra" onPress={() => setFace(f => (f === 'back' ? 'front' : 'back'))} style={styles.boutonCameraRond}>
                <Ionicons name="camera-reverse-outline" size={22} color="#FFFFFF" />
              </Pressionnable>
            </View>

            <View style={[styles.cadreVisee, format === 'banniere' ? { width: 310, height: 174 } : { width: 240, height: 240 }]} />

            <View style={{ alignItems: 'center', gap: 10 }}>
              <MessageErreur message={erreur} />
              <Pressionnable accessibilityRole="button" accessibilityLabel="Prendre la photo" disabled={envoi} onPress={() => void capturerPhoto()} style={styles.declencheur}>
                {envoi ? <ActivityIndicator color={CP.encre} /> : <View style={styles.declencheurCoeur} />}
              </Pressionnable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={fermerTout}>
      <View style={styles.voile}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={fermerTout} style={StyleSheet.absoluteFill} />
        <View style={[styles.feuille, { paddingBottom: Math.max(insets.bottom, 20) + 8 }]}>
          <View style={styles.entete}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.titre}>{titre}</Text>
              <Text style={styles.sous}>JPEG, PNG ou WebP · redimensionnement automatique</Text>
            </View>
            <Pressionnable accessibilityRole="button" accessibilityLabel="Fermer" onPress={fermerTout} style={styles.fermer}>
              <Ionicons name="close" size={20} color={CP.encre} />
            </Pressionnable>
          </View>

          {mode === 'galerie' && Platform.OS !== 'web' ? (
            <View style={{ height: 150, borderRadius: 18, overflow: 'hidden' }}>
              <WebView
                originWhitelist={['*']}
                source={{ html: PAGE_GALERIE_HTML }}
                onMessage={e => { if (e.nativeEvent.data) void televerserBase64(e.nativeEvent.data); }}
              />
            </View>
          ) : mode === 'lien' ? (
            <View style={{ gap: 12 }}>
              <Champ
                libelle="Adresse de l’image (https://…)"
                value={lien}
                onChangeText={t => { setLien(t); setErreur(null); }}
                autoCapitalize="none"
                placeholder="https://exemple.tn/photo.jpg"
                editable={!envoi}
              />
              <ActionPrincipale titre="Utiliser cette image" icone="checkmark-circle" chargement={envoi} onPress={() => void appliquerLien()} />
              <Pressionnable accessibilityRole="button" accessibilityLabel="Retour aux options" onPress={() => setMode('menu')} style={styles.optionLigne}>
                <Ionicons name="arrow-back" size={18} color={CP.encre} />
                <Text style={styles.optionTexte}>Autres méthodes d’import</Text>
              </Pressionnable>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {EST_WEB_FICHIER ? (
                <Pressionnable accessibilityRole="button" accessibilityLabel="Importer un fichier image" disabled={envoi} onPress={() => void importerSurWeb()} style={styles.optionPrincipale}>
                  <View style={styles.optionIcone}><Ionicons name="images" size={20} color={CP.vert} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitre}>Choisir une image sur cet appareil</Text>
                    <Text style={styles.optionSous}>Galerie ou fichier local</Text>
                  </View>
                  {envoi ? <ActivityIndicator color={CP.vert} /> : <Ionicons name="chevron-forward" size={18} color={CP.doux} />}
                </Pressionnable>
              ) : (
                <>
                  <Pressionnable accessibilityRole="button" accessibilityLabel="Prendre une photo" disabled={envoi} onPress={() => void ouvrirCamera()} style={styles.optionPrincipale}>
                    <View style={styles.optionIcone}><Ionicons name="camera" size={20} color={CP.vert} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionTitre}>Prendre en photo</Text>
                      <Text style={styles.optionSous}>Appareil photo en direct</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={CP.doux} />
                  </Pressionnable>

                  <Pressionnable accessibilityRole="button" accessibilityLabel="Choisir depuis la photothèque" disabled={envoi} onPress={() => setMode('galerie')} style={styles.optionLigne}>
                    <View style={[styles.optionIcone, { backgroundColor: CP.ambreClair }]}><Ionicons name="images-outline" size={20} color={CP.ambreFonce} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionTitre}>Choisir depuis la galerie</Text>
                      <Text style={styles.optionSous}>Photos enregistrées sur le téléphone</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={CP.doux} />
                  </Pressionnable>
                </>
              )}

              <Pressionnable accessibilityRole="button" accessibilityLabel="Utiliser un lien d’image" disabled={envoi} onPress={() => setMode('lien')} style={styles.optionLigne}>
                <View style={[styles.optionIcone, { backgroundColor: CP.fond }]}><Ionicons name="link-outline" size={20} color={CP.encre} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitre}>Lien d’image (URL)</Text>
                  <Text style={styles.optionSous}>Depuis votre site ou catalogue existant</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={CP.doux} />
              </Pressionnable>

              {actuelle ? (
                <Pressionnable accessibilityRole="button" accessibilityLabel="Retirer la photo et revenir à l’illustration" disabled={envoi} onPress={() => void retirerPhoto()} style={styles.optionSupprimer}>
                  <Ionicons name="trash-outline" size={18} color={CP.erreur} />
                  <Text style={styles.optionSupprimerTexte}>Retirer la photo (revenir à l’illustration FleetPulse)</Text>
                </Pressionnable>
              ) : null}
            </View>
          )}

          <MessageErreur message={erreur} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  voile: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(21,23,26,0.48)' },
  feuille: {
    backgroundColor: CP.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 14,
  },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titre: { fontFamily: FP.titre, fontSize: 20, color: CP.encre, letterSpacing: -0.3 },
  sous: { fontSize: 12.5, color: CP.doux, marginTop: 2 },
  fermer: { width: 40, height: 40, borderRadius: 20, backgroundColor: CP.fond, alignItems: 'center', justifyContent: 'center' },
  optionPrincipale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: CP.vertClair,
    borderWidth: 1,
    borderColor: 'rgba(31,122,77,0.22)',
  },
  optionLigne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: CP.surface,
    borderWidth: 1,
    borderColor: CP.ligne,
  },
  optionIcone: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  optionTitre: { fontFamily: FP.fort, fontSize: 15, color: CP.encre },
  optionSous: { fontSize: 12.5, color: CP.doux, marginTop: 1 },
  optionTexte: { fontFamily: FP.fort, fontSize: 14, color: CP.encre },
  optionSupprimer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 18,
    backgroundColor: CP.erreurClair,
  },
  optionSupprimerTexte: { fontFamily: FP.fort, fontSize: 13.5, color: CP.erreur },
  cameraPage: { flex: 1, backgroundColor: '#000' },
  cameraSurcouche: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 20 },
  cameraHaut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cameraTitre: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 16 },
  boutonCameraRond: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  cadreVisee: { alignSelf: 'center', borderRadius: 24, borderWidth: 3, borderColor: CP.ambre },
  declencheur: { width: 74, height: 74, borderRadius: 37, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: CP.ambre },
  declencheurCoeur: { width: 56, height: 56, borderRadius: 28, backgroundColor: CP.ambre },
});
