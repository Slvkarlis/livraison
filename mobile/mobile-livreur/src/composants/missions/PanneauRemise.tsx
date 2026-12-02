import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Champ,
  GlisserPourConfirmer,
  MessageErreur,
  Pressionnable,
  api,
  ecartEncaissement,
  formatMontant,
  lireMontant,
  type Mission,
} from '@fleetpulse/shared';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { envoyerOuGarder, useActionsEnAttente } from '../horsLigne';
import { BoutonAction, CarteBlanche } from '../uiLivreur';
import { ScannerQr } from './ScannerQr';

const LONGUEUR_CODE = 6;

/**
 * US-306 : parcours de remise unifie et rapide :
 * - Choix direct « Montant exact » (par defaut) ou « Autre montant » (avec motif si ecart)
 * - 1 bouton principal vert « Scanner le QR du client » + saisie du code SMS repliable
 */
export function PanneauRemise({
  mission,
  onLivree,
}: {
  mission: Mission;
  onLivree: (mission: Mission) => void;
}) {
  const attendu = mission.montantACollecter;
  const sansEspeces = attendu <= 0;

  const [modeAutreMontant, setModeAutreMontant] = useState(false);
  const [montantSaisi, setMontantSaisi] = useState(String(attendu));
  const [motif, setMotif] = useState('');
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [saisieCodeSms, setSaisieCodeSms] = useState(false);
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const enAttente = useActionsEnAttente(mission.id).some((a) => a.type === 'remise');

  const encaisse = sansEspeces ? 0 : modeAutreMontant ? lireMontant(montantSaisi) : attendu;
  const ecart = encaisse == null ? 0 : ecartEncaissement(encaisse, attendu);
  const montantValide = encaisse != null && (ecart === 0 || motif.trim().length >= 5);
  const codeComplet = code.replace(/\s/g, '').length === LONGUEUR_CODE;

  async function valider(preuve: string) {
    if (encaisse == null || !montantValide) return;
    setScannerOuvert(false);
    setEnvoi(true);
    setErreur(null);
    try {
      const motifEcart = ecart === 0 ? null : motif.trim();
      // Sans réseau : la remise est gardée et rejouée (sans double encaissement : le serveur ignore un rejeu)
      const resultat = await envoyerOuGarder('remise', mission.id, { montantEncaisse: encaisse, motifEcart, preuve },
        () => api.validerRemise(mission.id, encaisse, motifEcart, preuve));
      if (resultat !== 'en-attente') onLivree(resultat);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Remise impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  if (enAttente) {
    return (
      <CarteBlanche style={styles.carte}>
        <View style={styles.attente} accessibilityRole="alert">
          <Ionicons name="cloud-offline-outline" size={20} color={C.ambreFonce} />
          <View style={styles.flex}>
            <Text style={styles.attenteTitre}>Remise enregistrée sans réseau</Text>
            <Text style={styles.attenteTexte}>
              Elle sera envoyée automatiquement dès le retour de la connexion. Un QR client expire en 2 minutes : sans réseau,
              préférez le code à 6 chiffres du client. En cas de refus, un message s’affichera.
            </Text>
          </View>
        </View>
      </CarteBlanche>
    );
  }

  return (
    <CarteBlanche style={styles.carte}>
      {/* Bloc 1 : Encaissement clair en 1 touche */}
      {sansEspeces ? (
        <View style={styles.banniereCarte}>
          <Ionicons name="card-outline" size={20} color={C.vert} />
          <View style={styles.flex}>
            <Text style={styles.banniereCarteTitre}>Commande payée par carte</Text>
            <Text style={styles.banniereCarteSous}>Aucune espèce à demander au client.</Text>
          </View>
        </View>
      ) : (
        <View style={styles.blocEncaissement}>
          <View style={styles.ligneTitre}>
            <Text style={styles.sousSection}>1. Encaissement espèces</Text>
            <Text style={styles.attenduBadge}>{formatMontant(attendu)}</Text>
          </View>

          <View style={styles.choixMontant}>
            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel={`Montant exact, ${formatMontant(attendu)}${!modeAutreMontant ? ', sélectionné' : ''}`}
              onPress={() => {
                setModeAutreMontant(false);
                setMontantSaisi(String(attendu));
                setErreur(null);
              }}
              style={[styles.carteChoix, !modeAutreMontant && styles.carteChoixActive]}
            >
              <Ionicons
                name={!modeAutreMontant ? 'radio-button-on' : 'radio-button-off'}
                size={18}
                color={!modeAutreMontant ? C.ambreFonce : C.doux}
              />
              <View style={styles.flex}>
                <Text style={styles.choixTitre}>Montant exact</Text>
                <Text style={styles.choixSous}>{formatMontant(attendu)} reçus</Text>
              </View>
            </Pressionnable>

            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel={`Autre montant${modeAutreMontant ? ', sélectionné' : ''}`}
              onPress={() => setModeAutreMontant(true)}
              style={[styles.carteChoix, modeAutreMontant && styles.carteChoixActive]}
            >
              <Ionicons
                name={modeAutreMontant ? 'radio-button-on' : 'radio-button-off'}
                size={18}
                color={modeAutreMontant ? C.ambreFonce : C.doux}
              />
              <View style={styles.flex}>
                <Text style={styles.choixTitre}>Autre montant</Text>
                <Text style={styles.choixSous}>Écart / appoint</Text>
              </View>
            </Pressionnable>
          </View>

          {modeAutreMontant ? (
            <View style={styles.saisieEcart}>
              <Champ
                libelle="Montant réellement reçu (DT)"
                value={montantSaisi}
                onChangeText={setMontantSaisi}
                keyboardType="decimal-pad"
              />
              {encaisse == null ? (
                <Text style={styles.alerte}>Saisissez un montant valide (ex. 12,500).</Text>
              ) : ecart !== 0 ? (
                <>
                  <Text style={styles.alerte}>
                    Écart de {ecart > 0 ? '+' : ''}
                    {formatMontant(ecart)} — indiquez un motif (5 caractères min.) pour débloquer la remise.
                  </Text>
                  <Champ
                    libelle="Motif de l’écart"
                    value={motif}
                    onChangeText={setMotif}
                    placeholder="Ex. client sans monnaie exacte"
                    maxLength={300}
                  />
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.separateur} />

      {/* Bloc 2 : Validation de la remise */}
      <View style={styles.blocPreuve}>
        <Text style={styles.sousSection}>{sansEspeces ? 'Confirmer la remise' : '2. Confirmer la remise au client'}</Text>
        <Text style={styles.aide}>Scannez le QR affiché sur le téléphone du client pour clôturer la course.</Text>

        <MessageErreur message={erreur} />

        <BoutonAction
          titre="Scanner le QR du client"
          icone="qr-code-outline"
          ton="engagement"
          chargement={envoi && !code}
          desactive={!montantValide}
          onPress={() => {
            setErreur(null);
            setScannerOuvert(true);
          }}
        />

        <Pressionnable
          accessibilityRole="button"
          accessibilityLabel="Valider avec le code SMS du client"
          onPress={() => setSaisieCodeSms((v) => !v)}
          style={styles.basculeSms}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={C.ambreFonce} />
          <Text style={styles.basculeTexte}>
            {saisieCodeSms ? 'Masquer le code SMS' : 'Utiliser le code SMS à 6 chiffres du client'}
          </Text>
          <Ionicons name={saisieCodeSms ? 'chevron-up' : 'chevron-down'} size={16} color={C.ambreFonce} />
        </Pressionnable>

        {saisieCodeSms ? (
          <View style={styles.blocCode}>
            <Champ
              libelle="Code de remise à 6 chiffres"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={LONGUEUR_CODE + 1}
              placeholder="123456"
              editable={!envoi}
            />
            <GlisserPourConfirmer
              libelle={
                !montantValide
                  ? 'Complétez d’abord le montant ci-dessus'
                  : codeComplet
                    ? 'Glisser : commande livrée'
                    : 'Saisissez les 6 chiffres'
              }
              chargement={envoi && !!code}
              desactive={!codeComplet || !montantValide}
              onConfirmer={() => void valider(code)}
              icone={<Ionicons name="checkmark" size={24} color={codeComplet && montantValide ? C.encre : C.doux} />}
            />
          </View>
        ) : null}
      </View>

      <Modal visible={scannerOuvert} animationType="slide" onRequestClose={() => setScannerOuvert(false)}>
        <ScannerQr
          consigne="Visez le QR affiché par le client"
          onScan={(contenu) => void valider(contenu)}
          onFermer={() => {
            setScannerOuvert(false);
            setSaisieCodeSms(true);
          }}
        />
      </Modal>
    </CarteBlanche>
  );
}

const styles = StyleSheet.create({
  attente: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, backgroundColor: C.ambreClair },
  attenteTitre: { fontFamily: F.fort, fontWeight: '800', fontSize: 15, color: C.encre },
  attenteTexte: { fontSize: 13.5, color: C.encre, lineHeight: 19, marginTop: 2 },
  carte: {
    gap: 14,
  },
  flex: {
    flex: 1,
  },
  banniereCarte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: C.vertClair,
  },
  banniereCarteTitre: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 14.5,
    color: C.vert,
  },
  banniereCarteSous: {
    fontSize: 12.5,
    color: C.vert,
  },
  blocEncaissement: {
    gap: 10,
  },
  ligneTitre: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sousSection: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 16.5,
    color: C.encre,
    letterSpacing: -0.2,
  },
  attenduBadge: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 16,
    color: C.ambreFonce,
    fontVariant: ['tabular-nums'],
  },
  choixMontant: {
    flexDirection: 'row',
    gap: 8,
  },
  carteChoix: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: C.fond,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  carteChoixActive: {
    backgroundColor: C.ambreClair,
    borderColor: C.ambreFonce,
  },
  choixTitre: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13.5,
    color: C.encre,
  },
  choixSous: {
    fontSize: 12,
    color: C.doux,
    fontVariant: ['tabular-nums'],
  },
  saisieEcart: {
    paddingTop: 4,
    gap: 4,
  },
  alerte: {
    fontSize: 13,
    fontWeight: '600',
    color: C.erreur,
    marginBottom: 6,
  },
  separateur: {
    height: 1,
    backgroundColor: C.ligne,
  },
  blocPreuve: {
    gap: 10,
  },
  aide: {
    fontSize: 13.5,
    color: C.doux,
    lineHeight: 19,
  },
  basculeSms: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    backgroundColor: C.fond,
    paddingHorizontal: 12,
  },
  basculeTexte: {
    fontFamily: F.fort,
    fontWeight: '700',
    fontSize: 13,
    color: C.ambreFonce,
  },
  blocCode: {
    paddingTop: 4,
    gap: 6,
  },
});
