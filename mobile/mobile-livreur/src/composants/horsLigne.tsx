import Ionicons from '@expo/vector-icons/Ionicons';
import { api, creerFileHorsLigne, estTransitoire, type ActionEnAttente, type TypeAction } from '@fleetpulse/shared';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';

/**
 * Actions du coursier gardées hors ligne (scan de collecte, validation de remise) et rejouées au retour du réseau.
 * Logique et garanties anti-double envoi : packages/shared/src/fileHorsLigne.ts.
 */
const CLE = 'fleetpulse.livreur.actions-hors-ligne';
const REESSAI_MS = 15000;

const stockage = Platform.OS === 'web'
  ? { lire: async () => globalThis.localStorage?.getItem(CLE) ?? null,
      ecrire: async (v: string | null) => { if (v) globalThis.localStorage?.setItem(CLE, v); else globalThis.localStorage?.removeItem(CLE); } }
  : { lire: () => SecureStore.getItemAsync(CLE),
      ecrire: async (v: string | null) => { if (v) await SecureStore.setItemAsync(CLE, v); else await SecureStore.deleteItemAsync(CLE); } };

export const fileHorsLigne = creerFileHorsLigne(stockage, (a) =>
  a.type === 'collecte'
    ? api.confirmerCollecte(a.missionId, String(a.corps.code))
    : api.validerRemise(a.missionId, Number(a.corps.montantEncaisse), (a.corps.motifEcart as string | null) ?? null, String(a.corps.preuve)));

/**
 * Essaie l'envoi ; si le réseau manque (ou le serveur ne répond pas), met l'action en file.
 * Renvoie la mission si elle est partie, 'en-attente' si elle est gardée sur le téléphone.
 */
export async function envoyerOuGarder<T>(type: TypeAction, missionId: number, corps: Record<string, unknown>, envoi: () => Promise<T>): Promise<T | 'en-attente'> {
  try {
    return await envoi();
  } catch (e) {
    if (!estTransitoire(e) || (e as { status?: number }).status === 401) throw e;
    if (!(await fileHorsLigne.ajouter(type, missionId, corps))) throw new Error('Trop d’actions en attente : retrouvez du réseau avant de continuer.');
    return 'en-attente';
  }
}

/** Actions en attente pour une mission (pour afficher « envoi en attente » à la place du bouton). */
export function useActionsEnAttente(missionId?: number): ActionEnAttente[] {
  const [file, setFile] = useState<ActionEnAttente[]>([]);
  useEffect(() => {
    void fileHorsLigne.lister().then(setFile);
    return fileHorsLigne.abonner(setFile);
  }, []);
  return missionId == null ? file : file.filter((a) => a.missionId === missionId);
}

/**
 * Rejoue la file au démarrage, au retour au premier plan et toutes les 15 s tant qu'elle n'est pas vide.
 * Affiche un bandeau discret : actions en attente, puis refus éventuels du serveur (ex. QR expiré).
 */
export function RejeuHorsLigne({ onEnvoye }: { onEnvoye?: () => void }) {
  const file = useActionsEnAttente();
  const [refus, setRefus] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    const rejouer = () => void fileHorsLigne.rejouer().then((r) => {
      if (!actif) return;
      if (r.envoyees.length) onEnvoye?.();
      if (r.refusees.length) setRefus(r.refusees.map((x) => `${x.action.type === 'collecte' ? 'Collecte' : 'Remise'} n° ${x.action.missionId} : ${x.message}`).join('\n'));
    });
    rejouer();
    const minuterie = setInterval(() => { if (file.length) rejouer(); }, REESSAI_MS);
    const abonnement = AppState.addEventListener('change', (etat) => { if (etat === 'active') rejouer(); });
    return () => { actif = false; clearInterval(minuterie); abonnement.remove(); };
  }, [file.length, onEnvoye]);

  if (!file.length && !refus) return null;
  return (
    <View style={[styles.bandeau, refus && !file.length ? styles.refus : null]} accessibilityRole="alert">
      <Ionicons name={file.length ? 'cloud-offline-outline' : 'alert-circle-outline'} size={18} color={file.length ? C.ambreFonce : C.erreur} />
      <Text style={styles.texte} onPress={() => setRefus(null)}>
        {file.length
          ? `${file.length} action${file.length > 1 ? 's' : ''} en attente de réseau : envoi automatique dès le retour de la connexion.`
          : `${refus}\nToucher pour fermer.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bandeau: { position: 'absolute', left: 12, right: 12, bottom: 96, flexDirection: 'row', gap: 10, alignItems: 'center',
    padding: 12, borderRadius: 16, backgroundColor: C.ambreClair, borderWidth: 1, borderColor: C.ambre, zIndex: 50 },
  refus: { backgroundColor: C.erreurFond, borderColor: C.erreur },
  texte: { flex: 1, fontFamily: F.gras, fontWeight: '700', fontSize: 13, color: C.encre, lineHeight: 18 },
});
