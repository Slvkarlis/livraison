import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressionnable, api, useEvenementsCommandes } from '@fleetpulse/shared';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CP, ErreurPartenaire, FP, useRessourcePartenaire } from './InterfacePartenaire';
import { InterrupteurPartenaire } from './InterrupteurPartenaire';
import { Puce } from './Puce';

export function PanneauBoutique({ compact = false }: { compact?: boolean }) {
  const lire = useCallback(async () => ({ boutique: await api.boutique(), commerce: await api.commerce() }), []);
  const r = useRessourcePartenaire(lire);
  // Une reponse du commerce remet le compteur d'expirations a zero : l'etat se relit a chaque evenement de commande.
  useEvenementsCommandes(() => { void r.charger(); });
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const verrou = useRef(false);
  const etat = r.donnees?.boutique;
  const commerce = r.donnees?.commerce;
  const pause = !!etat?.pauseJusqua && !etat.acceptePourCommandes;
  const actif = !!etat?.acceptePourCommandes;

  async function executer(faire: () => Promise<unknown>) {
    if (verrou.current) return;
    verrou.current = true;
    setEnvoi(true);
    setErreurAction(null);
    try {
      await faire();
      await r.charger();
    } catch (e) {
      setErreurAction(e instanceof Error ? e.message : 'Modification impossible. Réessayez.');
    } finally {
      verrou.current = false;
      setEnvoi(false);
    }
  }

  const heureReprise = etat?.pauseJusqua
    ? new Date(etat.pauseJusqua).toLocaleTimeString('fr-FR', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' })
    : null;

  if (compact) {
    return (
      <View style={{ gap: 8 }}>
        <View style={styles.pastilleCreme}>
          <View style={[styles.pointStatut, { backgroundColor: actif ? CP.vert : pause ? CP.ambreFonce : '#8A8E95' }]} />
          <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
            <Text style={styles.pastilleTitre} numberOfLines={1}>
              {!etat ? 'Chargement…' : actif ? `Ouvert · ${commerce?.nomCommerce ?? 'Commerce'}` : pause ? `En pause jusqu’à ${heureReprise}` : `Fermé · ${commerce?.nomCommerce ?? 'Commerce'}`}
            </Text>
          </View>
          {pause ? (
            <Pressionnable
              accessibilityRole="button"
              accessibilityLabel="Reprendre les commandes"
              disabled={envoi}
              onPress={() => void executer(() => api.reprendreBoutique())}
              style={styles.boutonReprendreMini}
            >
              <Text style={styles.boutonReprendreMiniTexte}>Reprendre</Text>
            </Pressionnable>
          ) : (
            <InterrupteurPartenaire
              libelle="Ouvrir ou fermer le commerce"
              valeur={commerce?.ouvert ?? false}
              desactive={envoi || !commerce || (!commerce.ouvert && !commerce.zoneId)}
              onChanger={ouvert => void executer(() => api.ouverture(ouvert))}
            />
          )}
        </View>
        {commerce && !commerce.ouvert && !commerce.zoneId ? (
          <Text style={styles.alerteZone}>Zone non rattachée : contactez votre responsable pour ouvrir.</Text>
        ) : null}
        {etat && etat.expirationsConsecutives > 0 ? (
          <Text style={styles.alerteZone}>{etat.expirationsConsecutives} commande(s) expirée(s) sans réponse.</Text>
        ) : null}
        <ErreurPartenaire message={r.erreur ?? erreurAction} horsConnexion={r.horsConnexion} reessayer={() => { setErreurAction(null); void r.charger(); }} />
      </View>
    );
  }

  return (
    <View style={styles.carte}>
      <View style={styles.ligne}>
        <View style={[styles.iconeDisque, { backgroundColor: actif ? CP.vertClair : pause ? CP.ambreClair : CP.fond }]}>
          <Ionicons name="storefront" size={20} color={actif ? CP.vert : pause ? CP.ambreFonce : CP.doux} />
        </View>
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Text style={styles.carteTitre}>
            {!etat ? 'État de la boutique…' : actif ? 'Ouvert · prêt à recevoir' : pause ? `En pause jusqu’à ${heureReprise}` : 'Boutique fermée'}
          </Text>
          <Text style={styles.carteSous}>
            {actif ? 'Les clients de votre zone peuvent commander' : pause ? 'Réouverture automatique prévue' : 'Activez pour recevoir des commandes'}
          </Text>
        </View>
        <InterrupteurPartenaire
          libelle="Ouvrir ou fermer le commerce"
          valeur={commerce?.ouvert ?? false}
          desactive={envoi || !commerce || (!commerce.ouvert && !commerce.zoneId)}
          onChanger={ouvert => void executer(() => api.ouverture(ouvert))}
        />
      </View>

      {commerce && !commerce.ouvert && !commerce.zoneId ? (
        <Text style={styles.erreurTexte}>Une zone est nécessaire pour ouvrir. Contactez votre responsable.</Text>
      ) : null}

      {pause ? (
        <Pressionnable
          accessibilityRole="button"
          accessibilityLabel="Reprendre les commandes"
          disabled={envoi}
          onPress={() => void executer(() => api.reprendreBoutique())}
          style={styles.boutonReprendre}
        >
          <Ionicons name="play" size={16} color="#FFFFFF" />
          <Text style={styles.boutonReprendreTexte}>Reprendre les commandes maintenant</Text>
        </Pressionnable>
      ) : actif ? (
        <View style={styles.pauseSection}>
          <Text style={styles.pauseLabel}>Pause rapide en cas de coup de feu</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[15, 30, 60].map(minutes => (
              <Puce
                key={minutes}
                compact
                libelle={`Pause ${minutes === 60 ? '1 h' : `${minutes} min`}`}
                actif={false}
                desactive={envoi}
                onPress={() => void executer(() => api.pauseBoutique(minutes))}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {etat && etat.expirationsConsecutives > 0 ? (
        <Text style={styles.erreurTexte}>
          {etat.expirationsConsecutives} commande(s) sans réponse. Une pause automatique peut s’appliquer.
        </Text>
      ) : null}

      <ErreurPartenaire message={r.erreur ?? erreurAction} horsConnexion={r.horsConnexion} reessayer={() => { setErreurAction(null); void r.charger(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  pastilleCreme: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CP.creme,
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 48,
    shadowColor: '#7A5200',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  pointStatut: { width: 10, height: 10, borderRadius: 5 },
  pastilleTitre: { fontFamily: FP.fort, fontSize: 14, color: CP.encre },
  boutonReprendreMini: { backgroundColor: CP.encre, borderRadius: 999, paddingHorizontal: 14, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  boutonReprendreMiniTexte: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 12.5 },
  alerteZone: { fontSize: 12.5, fontWeight: '700', color: CP.encre, backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  carte: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 14 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconeDisque: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  carteTitre: { fontFamily: FP.titre, fontSize: 17, color: CP.encre, letterSpacing: -0.2 },
  carteSous: { fontSize: 13, color: CP.doux, marginTop: 2 },
  pauseSection: { borderTopWidth: 1, borderTopColor: CP.ligne, paddingTop: 12, gap: 8 },
  pauseLabel: { fontSize: 12.5, color: CP.doux, fontWeight: '600' },
  boutonReprendre: { backgroundColor: CP.vert, borderRadius: 24, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  boutonReprendreTexte: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 14.5 },
  erreurTexte: { color: CP.erreur, fontSize: 13, fontWeight: '600' },
});
