import Ionicons from '@expo/vector-icons/Ionicons';
import {
  COMMENTAIRE_REFUS_MAX,
  Champ,
  MOTIFS_REFUS,
  MessageErreur,
  Pressionnable,
  api,
  verifierRefus,
  verifierTempsPreparation,
  type CommandeDetail,
  type MotifRefus,
} from '@fleetpulse/shared';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { heureDans } from './EnteteCarte';
import { CP, FP } from './InterfacePartenaire';
import { Puce } from './Puce';

/**
 * Bloc de décision épuré (standard Glovo Partner) :
 * - 1 rangée de délais compacts (10, 15, 20, 30 min + Autre)
 * - 1 barre d'action claire côte à côte : [ Refuser | Accepter · 15 min ]
 * Sans carte imbriquée ni empilement de boutons pleine largeur.
 */
export function DecisionCommande({
  commande,
  onDecision,
  dansCarte = false,
}: {
  commande: CommandeDetail;
  onDecision: (maj: CommandeDetail, message: string) => void;
  dansCarte?: boolean;
}) {
  const [refus, setRefus] = useState(false);
  const [temps, setTemps] = useState(15);
  const [autre, setAutre] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [motif, setMotif] = useState<MotifRefus | null>(null);
  const [commentaire, setCommentaire] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const verrou = useRef(false);

  const minutes = autre ? Number(saisie) : temps;
  const minutesValides = Number.isFinite(minutes) && minutes > 0;

  async function executer(motifChoisi?: MotifRefus) {
    if (verrou.current) return;
    const invalide = refus ? verifierRefus(motifChoisi ?? motif, commentaire) : autre ? verifierTempsPreparation(saisie) : null;
    if (invalide) { setErreur(invalide); return; }
    verrou.current = true;
    setEnvoi(true);
    setErreur(null);
    try {
      const maj = refus
        ? await api.refuserCommande(commande.id, (motifChoisi ?? motif)!, commentaire)
        : await api.accepterCommande(commande.id, minutes);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onDecision(maj, refus ? 'Commande refusée. Le client est informé.' : `Commande acceptée · préparation ${minutes} min.`);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Action impossible. Réessayez.');
    } finally {
      verrou.current = false;
      setEnvoi(false);
    }
  }

  return (
    <View style={[ dansCarte ? styles.blocInterne : styles.carteAutonome ]}>
      {refus ? (
        <View style={{ gap: 12 }}>
          <View style={styles.enteteLigne}>
            <Text accessibilityRole="header" style={styles.titre}>Motif du refus</Text>
            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel="Revenir à l’acceptation"
              disabled={envoi}
              onPress={() => { setRefus(false); setErreur(null); }}
              style={styles.lienRetour}
            >
              <Text style={styles.lienRetourTexte}>Annuler</Text>
            </Pressionnable>
          </View>
          <Text style={styles.aide}>Touchez un motif pour informer immédiatement le client.</Text>
          <View style={styles.grilleMotifs}>
            {MOTIFS_REFUS.map(m => (
              <Puce
                key={m.id}
                compact
                libelle={m.id === 'TROP_DE_COMMANDES' ? 'Trop occupé' : m.id === 'FERMETURE' ? 'Fermé' : m.libelle}
                actif={motif === m.id}
                desactive={envoi}
                onPress={() => { setMotif(m.id); if (m.id !== 'AUTRE') void executer(m.id); }}
              />
            ))}
          </View>
          {motif === 'AUTRE' ? (
            <View style={{ gap: 10 }}>
              <Champ
                libelle="Précisez le motif"
                value={commentaire}
                onChangeText={setCommentaire}
                multiline
                maxLength={COMMENTAIRE_REFUS_MAX}
                editable={!envoi}
              />
              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel="Confirmer le refus"
                disabled={envoi}
                onPress={() => void executer()}
                style={[styles.boutonDanger, envoi && { opacity: 0.6 }]}
              >
                {envoi ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.boutonPrimaireTexte}>Confirmer le refus</Text>}
              </Pressionnable>
            </View>
          ) : null}
          <MessageErreur message={erreur} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <View style={styles.enteteLigne}>
            <Text accessibilityRole="header" style={styles.titre}>Temps de préparation</Text>
            {minutesValides ? <Text style={styles.preteVers}>Prête vers {heureDans(minutes)}</Text> : null}
          </View>

          <View style={styles.delaisLigne}>
            {([10, 15, 20, 30] as const).map(n => {
              const actif = !autre && temps === n;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={`${n} min`}
                  accessibilityState={{ selected: actif, disabled: envoi }}
                  disabled={envoi}
                  onPress={() => { setTemps(n); setAutre(false); setErreur(null); }}
                  style={({ pressed }) => [styles.delaiBouton, actif ? styles.delaiActif : styles.delaiInactif, pressed && { opacity: 0.8 }]}
                >
                  <Text style={[styles.delaiValeur, actif && { color: CP.encre }]}>{n}</Text>
                  <Text style={[styles.delaiUnite, actif && { color: CP.ambreFonce }]}>min</Text>
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Délai personnalisé"
              accessibilityState={{ selected: autre, disabled: envoi }}
              disabled={envoi}
              onPress={() => { setAutre(!autre); setErreur(null); }}
              style={({ pressed }) => [styles.delaiBouton, { flex: 0.9 }, autre ? styles.delaiActif : styles.delaiInactif, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="options-outline" size={16} color={autre ? CP.ambreFonce : CP.doux} />
              <Text style={[styles.delaiUnite, autre && { color: CP.encre, fontWeight: '800' }]}>Autre</Text>
            </Pressable>
          </View>

          {autre ? (
            <Champ
              libelle="Préparation en minutes (1 à 180)"
              keyboardType="number-pad"
              value={saisie}
              onChangeText={setSaisie}
              maxLength={3}
              editable={!envoi}
              erreur={saisie ? verifierTempsPreparation(saisie) ?? undefined : undefined}
            />
          ) : null}

          <MessageErreur message={erreur} />

          <View style={styles.actionsBarre}>
            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel="Refuser la commande"
              disabled={envoi}
              onPress={() => { setRefus(true); setErreur(null); }}
              style={[styles.boutonRefuser, envoi && { opacity: 0.5 }]}
            >
              <Text style={styles.boutonRefuserTexte}>Refuser</Text>
            </Pressionnable>

            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel={`Accepter · ${minutesValides ? `${minutes} min` : 'choisir un délai'}`}
              disabled={envoi}
              onPress={() => void executer()}
              style={[styles.boutonAccepter, envoi && { opacity: 0.7 }]}
            >
              {envoi ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.boutonPrimaireTexte}>
                    {`Accepter · ${minutesValides ? `${minutes} min` : 'délai'}`}
                  </Text>
                </>
              )}
            </Pressionnable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  blocInterne: { borderTopWidth: 1, borderTopColor: CP.ligne, paddingTop: 14 },
  carteAutonome: { backgroundColor: CP.surface, borderRadius: 22, padding: 16 },
  enteteLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titre: { fontFamily: FP.fort, fontSize: 15, color: CP.encre },
  preteVers: { fontSize: 13, color: CP.ambreFonce, fontWeight: '700' },
  aide: { fontSize: 13.5, color: CP.doux, lineHeight: 19 },
  delaisLigne: { flexDirection: 'row', gap: 6 },
  delaiBouton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  delaiActif: {
    backgroundColor: CP.ambreClair,
    borderColor: CP.ambreFonce,
  },
  delaiInactif: {
    backgroundColor: CP.fond,
    borderColor: 'transparent',
  },
  delaiValeur: { fontFamily: FP.titre, fontSize: 16, color: CP.encre, lineHeight: 19 },
  delaiUnite: { fontSize: 11.5, color: CP.doux, fontWeight: '600' },
  grilleMotifs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionsBarre: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  boutonRefuser: {
    minHeight: 54,
    paddingHorizontal: 18,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: CP.ligne,
    backgroundColor: CP.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boutonRefuserTexte: { fontFamily: FP.fort, fontSize: 14.5, color: CP.erreur },
  boutonAccepter: {
    flex: 1,
    minHeight: 54,
    borderRadius: 28,
    backgroundColor: CP.vert,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  boutonDanger: {
    minHeight: 52,
    borderRadius: 28,
    backgroundColor: CP.erreur,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boutonPrimaireTexte: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 15.5 },
  lienRetour: { minHeight: 36, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  lienRetourTexte: { color: CP.ambreFonce, fontFamily: FP.fort, fontSize: 13.5 },
});
