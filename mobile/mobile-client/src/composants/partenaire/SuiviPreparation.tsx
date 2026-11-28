import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AJUSTEMENTS_PREPARATION_MAX,
  Champ,
  GlisserPourConfirmer,
  MessageErreur,
  Pressionnable,
  TEMPS_PREPARATION_PROPOSES,
  api,
  formatHeure,
  useMouvementReduit,
  verifierTempsPreparation,
  type CommandeDetail,
} from '@fleetpulse/shared';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ActionPrincipale, CP, FP } from './InterfacePartenaire';
import { Puce } from './Puce';

const ETAPES = ['Acceptée', 'En cuisine', 'Prête'];

export function SuiviPreparation({
  commande,
  onMaj,
}: {
  commande: CommandeDetail;
  onMaj: (maj: CommandeDetail, message: string) => void;
}) {
  const [panneau, setPanneau] = useState<'actions' | 'ajuster' | 'prete'>('actions');
  const [temps, setTemps] = useState<number | 'autre'>(10);
  const [tempsSaisi, setTempsSaisi] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [confirmationTactile, setConfirmationTactile] = useState(false);
  const verrou = useRef(false);

  const restants = Math.max(0, AJUSTEMENTS_PREPARATION_MAX - commande.nbAjustementsPreparation);
  const enPreparation = commande.statut === 'EN_PREPARATION';

  async function executer(action: () => Promise<CommandeDetail>, message: string) {
    if (verrou.current) return;
    verrou.current = true;
    setEnvoi(true);
    setErreur(null);
    try {
      onMaj(await action(), message);
      setPanneau('actions');
      setConfirmationTactile(false);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Action impossible.');
    } finally {
      verrou.current = false;
      setEnvoi(false);
    }
  }

  function ajuster() {
    const invalide = temps === 'autre' ? verifierTempsPreparation(tempsSaisi) : null;
    if (invalide) { setErreur(invalide); return; }
    const minutes = temps === 'autre' ? Number(tempsSaisi.trim()) : temps;
    void executer(() => api.ajusterPreparation(commande.id, minutes), `Nouveau délai annoncé au client : encore ${minutes} min.`);
  }

  if (panneau === 'ajuster') {
    return (
      <View style={styles.carte}>
        <View style={styles.enteteLigne}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.titre}>Ajuster le délai</Text>
            <Text style={styles.sousTitre}>
              {restants} ajustement{restants > 1 ? 's' : ''} restant{restants > 1 ? 's' : ''}
            </Text>
          </View>
          <Pressionnable accessibilityRole="button" accessibilityLabel="Annuler" disabled={envoi} onPress={() => { setPanneau('actions'); setErreur(null); }} style={styles.lienFermer}>
            <Text style={styles.lienFermerTexte}>Annuler</Text>
          </Pressionnable>
        </View>

        <View style={styles.choix}>
          {TEMPS_PREPARATION_PROPOSES.map(t => (
            <Puce key={t} compact libelle={`encore ${t} min`} actif={temps === t} desactive={envoi} onPress={() => setTemps(t)} />
          ))}
          <Puce compact libelle="Autre" actif={temps === 'autre'} desactive={envoi} onPress={() => setTemps('autre')} />
        </View>

        {temps === 'autre' ? (
          <Champ
            libelle="Minutes restantes (1 à 180)"
            value={tempsSaisi}
            onChangeText={setTempsSaisi}
            keyboardType="number-pad"
            maxLength={3}
            editable={!envoi}
          />
        ) : null}

        <MessageErreur message={erreur} />
        <ActionPrincipale titre="Annoncer ce nouveau délai" icone="time-outline" chargement={envoi} onPress={ajuster} />
      </View>
    );
  }

  if (panneau === 'prete') {
    return (
      <View style={styles.carte}>
        <View style={styles.enteteLigne}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.titre}>Colis emballé et prêt ?</Text>
            <Text style={styles.sousTitre}>Le livreur sera prévenu pour récupérer la commande.</Text>
          </View>
          <Pressionnable accessibilityRole="button" accessibilityLabel="Pas encore" disabled={envoi} onPress={() => { setPanneau('actions'); setErreur(null); setConfirmationTactile(false); }} style={styles.lienFermer}>
            <Text style={styles.lienFermerTexte}>Retour</Text>
          </Pressionnable>
        </View>

        <MessageErreur message={erreur} />

        <GlisserPourConfirmer
          libelle="Glisser : commande prête"
          chargement={envoi}
          icone={<Ionicons name="bag-check" size={22} color={CP.encre} />}
          onConfirmer={() => void executer(() => api.marquerPrete(commande.id), 'Commande prête : le livreur peut venir la récupérer.')}
        />

        <Pressionnable
          accessibilityRole="button"
          accessibilityLabel={confirmationTactile ? 'Oui, confirmer la commande prête' : 'Confirmer sans glisser'}
          disabled={envoi}
          onPress={() => {
            if (!confirmationTactile) { setConfirmationTactile(true); return; }
            void executer(() => api.marquerPrete(commande.id), 'Commande prête : le livreur peut venir la récupérer.');
          }}
          style={[styles.boutonSecondaire, confirmationTactile && { backgroundColor: CP.vertClair, borderColor: CP.vert }]}
        >
          <Text style={[styles.boutonSecondaireTexte, confirmationTactile && { color: CP.vert }]}>
            {confirmationTactile ? 'Oui, confirmer la commande prête' : 'Confirmer sans glisser'}
          </Text>
        </Pressionnable>
      </View>
    );
  }

  return (
    <View style={styles.carte}>
      <View style={styles.enteteLigne}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.titre}>
            {enPreparation ? 'Préparation en cuisine' : 'Prêt à lancer en cuisine'}
          </Text>
          <Text style={styles.sousTitre}>
            {commande.pretePrevueLe
              ? `Annoncée prête vers ${formatHeure(new Date(commande.pretePrevueLe))}`
              : 'Lancez la préparation dès que possible'}
          </Text>
        </View>
      </View>

      <View style={styles.etapes} accessibilityLiveRegion="polite" accessibilityLabel={`Étape ${enPreparation ? 2 : 1} sur 3`}>
        {ETAPES.map((e, i) => {
          const fait = i < (enPreparation ? 2 : 1);
          return (
            <View key={e} style={styles.etape}>
              <BarreEtape fait={fait} />
              <Text style={[styles.etapeTexte, fait && styles.etapeFaite]}>{e}</Text>
            </View>
          );
        })}
      </View>

      <MessageErreur message={erreur} />

      {!enPreparation ? (
        <ActionPrincipale
          titre="Commencer la préparation"
          icone="flame"
          chargement={envoi}
          onPress={() => void executer(() => api.commencerPreparation(commande.id), 'Préparation commencée.')}
        />
      ) : (
        <ActionPrincipale
          titre="Commande prête"
          icone="bag-check"
          desactive={envoi}
          onPress={() => { setPanneau('prete'); setErreur(null); }}
        />
      )}

      <View style={styles.actionsSecondaires}>
        {!enPreparation ? (
          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel="Commande prête"
            disabled={envoi}
            onPress={() => { setPanneau('prete'); setErreur(null); }}
            style={styles.actionChip}
          >
            <Ionicons name="checkmark-done-outline" size={16} color={CP.encre} />
            <Text style={styles.actionChipTexte}>Déjà prête</Text>
          </Pressionnable>
        ) : null}

        <Pressionnable
          accessibilityRole="button"
          accessibilityLabel={restants > 0 ? `Ajuster le délai (${restants} restant${restants > 1 ? 's' : ''})` : 'Délai déjà ajusté 2 fois'}
          disabled={envoi || restants === 0}
          onPress={() => { setPanneau('ajuster'); setErreur(null); }}
          style={[styles.actionChip, restants === 0 && { opacity: 0.45 }]}
        >
          <Ionicons name="time-outline" size={16} color={CP.encre} />
          <Text style={styles.actionChipTexte}>
            {restants > 0 ? `Ajuster le délai (${restants} restant${restants > 1 ? 's' : ''})` : 'Délai ajusté 2 fois'}
          </Text>
        </Pressionnable>
      </View>
    </View>
  );
}

function BarreEtape({ fait }: { fait: boolean }) {
  const reduit = useMouvementReduit();
  const progression = useSharedValue(fait ? 1 : 0);
  useEffect(() => {
    progression.value = withTiming(fait ? 1 : 0, { duration: reduit ? 0 : 240 });
  }, [fait, progression, reduit]);
  const style = useAnimatedStyle(() => ({ opacity: progression.value }));
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: CP.ligne }}>
      <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: CP.vert }, style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 14 },
  enteteLigne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titre: { fontFamily: FP.titre, fontSize: 19, color: CP.encre, letterSpacing: -0.3 },
  sousTitre: { fontSize: 13.5, color: CP.doux, marginTop: 2 },
  etapes: { flexDirection: 'row', gap: 8 },
  etape: { flex: 1, gap: 6 },
  etapeTexte: { fontSize: 12, fontWeight: '700', color: CP.doux },
  etapeFaite: { color: CP.encre },
  choix: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionsSecondaires: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: 16,
    backgroundColor: CP.fond,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionChipTexte: { fontFamily: FP.fort, fontSize: 13, color: CP.encre },
  boutonSecondaire: {
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: CP.ligne,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  boutonSecondaireTexte: { fontFamily: FP.fort, fontSize: 14, color: CP.encre },
  lienFermer: { minHeight: 40, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  lienFermerTexte: { fontFamily: FP.fort, fontSize: 13.5, color: CP.ambreFonce },
});
