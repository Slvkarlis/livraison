import Ionicons from '@expo/vector-icons/Ionicons';
import { LIBELLES_MOTIF_ECHEC, MessageErreur, Pressionnable, api, type MotifEchec } from '@fleetpulse/shared';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, F } from '../../theme';
import { BoutonAction } from '../uiLivreur';

/** US-308 : signalement discret d'un imprevu (ne concurrence plus l'action principale de remise). */
export function DeclarerEchec({ missionId, onDeclare }: { missionId: number; onDeclare: () => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState<MotifEchec | null>(null);
  const [commentaire, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const motifs = Object.keys(LIBELLES_MOTIF_ECHEC) as MotifEchec[];

  async function envoyer() {
    if (!motif) {
      setErreur('Sélectionnez le motif rencontré sur place.');
      return;
    }
    if (motif === 'INCIDENT' && commentaire.trim().length < 5) {
      setErreur('Décrivez brièvement l’incident (5 caractères minimum).');
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      await api.declarerEchec(missionId, motif, commentaire.trim());
      setOuvert(false);
      onDeclare();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Envoi impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <>
      <Pressionnable
        onPress={() => setOuvert(true)}
        accessibilityRole="button"
        accessibilityLabel="Signaler un problème de livraison"
        style={styles.lienImprevu}
      >
        <Ionicons name="help-buoy-outline" size={17} color={C.doux} />
        <Text style={styles.lienImprevuTexte}>Impossible de remettre la commande ? Signaler un imprévu</Text>
      </Pressionnable>

      <Modal
        visible={ouvert}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!envoi) setOuvert(false);
        }}
      >
        <View style={styles.voile}>
          <View style={styles.feuille}>
            <View style={styles.poignee} />
            <Text style={styles.titre}>Signaler un imprévu</Text>
            <Text style={styles.sousTitre}>
              Le responsable sera immédiatement prévenu pour prendre le relais avec le client.
            </Text>

            <ScrollView style={styles.listeMotifs} showsVerticalScrollIndicator={false}>
              {motifs.map((m) => {
                const selectionne = motif === m;
                return (
                  <Pressionnable
                    key={m}
                    onPress={() => {
                      setMotif(m);
                      setErreur(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${LIBELLES_MOTIF_ECHEC[m]}${selectionne ? ', sélectionné' : ''}`}
                    style={[styles.ligne, selectionne && styles.ligneActive]}
                  >
                    <Text style={[styles.ligneTexte, selectionne && styles.ligneTexteActif]}>
                      {LIBELLES_MOTIF_ECHEC[m]}
                    </Text>
                    <Ionicons
                      name={selectionne ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={selectionne ? C.ambreFonce : C.doux}
                    />
                  </Pressionnable>
                );
              })}

              <TextInput
                style={styles.saisie}
                placeholder="Précisions utiles (obligatoires en cas d’incident)…"
                placeholderTextColor={C.doux}
                value={commentaire}
                onChangeText={setCommentaire}
                multiline
                maxLength={500}
                editable={!envoi}
              />
              <MessageErreur message={erreur} />
            </ScrollView>

            <View style={styles.actions}>
              <BoutonAction
                titre="Retour"
                ton="secondaire"
                desactive={envoi}
                onPress={() => setOuvert(false)}
                style={styles.bouton}
              />
              <BoutonAction
                titre="Envoyer au responsable"
                ton="dangerDoux"
                chargement={envoi}
                onPress={() => void envoyer()}
                style={styles.boutonPrincipal}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  lienImprevu: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  lienImprevuTexte: {
    fontSize: 13.5,
    fontWeight: '600',
    color: C.doux,
    textDecorationLine: 'underline',
  },
  voile: {
    flex: 1,
    backgroundColor: 'rgba(21,23,26,0.5)',
    justifyContent: 'flex-end',
  },
  feuille: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 20,
    paddingBottom: 32,
    maxHeight: '86%',
    gap: 10,
  },
  poignee: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.ligne,
    marginBottom: 4,
  },
  titre: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 22,
    color: C.encre,
    letterSpacing: -0.4,
  },
  sousTitre: {
    fontSize: 14,
    color: C.doux,
    lineHeight: 20,
    marginBottom: 4,
  },
  listeMotifs: {
    marginVertical: 4,
  },
  ligne: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    backgroundColor: C.fond,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  ligneActive: {
    backgroundColor: C.ambreClair,
    borderColor: C.ambreFonce,
  },
  ligneTexte: {
    color: C.encre,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  ligneTexteActif: {
    fontWeight: '800',
  },
  saisie: {
    borderWidth: 1,
    borderColor: C.ligne,
    backgroundColor: C.fond,
    borderRadius: 16,
    padding: 14,
    minHeight: 80,
    color: C.encre,
    fontSize: 15,
    marginTop: 4,
    marginBottom: 8,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  bouton: {
    flex: 1,
  },
  boutonPrincipal: {
    flex: 1.5,
  },
});
