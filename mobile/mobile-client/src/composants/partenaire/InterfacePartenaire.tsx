import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError, Bouton, EntreeAnimee, Pressionnable, useMouvementReduit, type Theme } from '@fleetpulse/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode, type SetStateAction } from 'react';
import { Animated, AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../client/ui';
import { AnimationEtat } from './AnimationEtat';

export const POLICE_MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/** Palette et typographie FleetPulse Partenaire alignees sur DESIGN.md (standard Glovo, identite ambre/graphite). */
export const CP = {
  ...C,
  creme: '#FFF4D6',
  erreur: '#C8312B',
  erreurClair: '#FBE9E7',
  attenteClair: '#FEF3C7',
  attenteTexte: '#92400E',
};
export const FP = F;

/** Les lectures peuvent être répétées ; aucune mutation n'est rejouée automatiquement. */
export function useRessourcePartenaire<T>(lire: () => Promise<T>, intervalle = 30000) {
  const [donnees, setDonnees] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [horsConnexion, setHorsConnexion] = useState(false);
  const [chargement, setChargement] = useState(true);
  const actif = useRef(false), sequence = useRef(0);
  const charger = useCallback(async () => {
    const numero = ++sequence.current;
    if (!actif.current) return;
    setChargement(true);
    try {
      const valeur = await lire();
      if (actif.current && numero === sequence.current) { setDonnees(valeur); setErreur(null); setHorsConnexion(false); }
    } catch (e) {
      if (actif.current && numero === sequence.current) {
        setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
        setHorsConnexion(e instanceof ApiError && e.status === 0);
      }
    } finally { if (actif.current && numero === sequence.current) setChargement(false); }
  }, [lire]);
  useFocusEffect(useCallback(() => {
    actif.current = true; void charger();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void charger(); }, intervalle);
    const ecoute = AppState.addEventListener('change', etat => { if (etat === 'active') void charger(); });
    return () => { actif.current = false; sequence.current++; clearInterval(timer); ecoute.remove(); };
  }, [charger, intervalle]));
  const appliquer = useCallback((valeur: SetStateAction<T | null>) => { sequence.current++; setDonnees(valeur); setChargement(false); }, []);
  return { donnees, setDonnees: appliquer, erreur, chargement, horsConnexion, charger };
}

export function ErreurPartenaire({ message, horsConnexion = false, reessayer }: { message: string | null; horsConnexion?: boolean; reessayer: () => void }) {
  if (!message) return null;
  return (
    <View accessibilityLiveRegion="polite" style={styles.erreurCarte}>
      <View style={styles.erreurLigne}>
        <Ionicons name={horsConnexion ? 'cloud-offline-outline' : 'alert-circle-outline'} size={20} color={CP.erreur} />
        <Text accessibilityRole="alert" style={styles.erreurTexte}>
          {horsConnexion ? 'Hors connexion, nouvelle tentative… ' : ''}{message}
        </Text>
      </View>
      <Pressionnable accessibilityRole="button" accessibilityLabel="Réessayer" onPress={reessayer} style={styles.erreurBouton}>
        <Ionicons name="refresh" size={16} color={CP.encre} />
        <Text style={styles.erreurBoutonTexte}>Réessayer</Text>
      </Pressionnable>
    </View>
  );
}

export function SquelettePartenaire() {
  return (
    <View accessible accessibilityLabel="Chargement en cours" style={{ gap: 12, paddingVertical: 12 }}>
      {[1, 2, 3].map(i => (
        <View key={i} style={styles.squeletteCarte}>
          <View style={{ width: '48%', height: 16, borderRadius: 8, backgroundColor: CP.ligne }} />
          <View style={{ width: '78%', height: 12, borderRadius: 6, backgroundColor: CP.fond }} />
        </View>
      ))}
    </View>
  );
}

/** État vide illustré avec icône vectorielle : sobre, centré et sans surcharge. */
export function EtatPartenaire({ icone = 'receipt-outline', titre, texte, action }: { icone?: keyof typeof Ionicons.glyphMap; titre: string; texte: string; action?: ReactNode }) {
  return (
    <EntreeAnimee>
      <View style={styles.etatVide}>
        <View style={styles.etatDisque}>
          {icone === 'search-outline' ? <AnimationEtat etat="vide" /> : <Ionicons name={icone} size={30} color={CP.ambreFonce} />}
        </View>
        <Text accessibilityRole="header" style={styles.etatTitre}>{titre}</Text>
        <Text style={styles.etatTexte}>{texte}</Text>
        {action}
      </View>
    </EntreeAnimee>
  );
}

/** Bouton d'action principale partenaire (vert FleetPulse quand il engage, secondaire épuré sinon). */
export function ActionPrincipale({
  titre,
  onPress,
  icone,
  chargement = false,
  desactive = false,
  ton = 'vert',
}: {
  titre: string;
  onPress: () => void;
  icone?: keyof typeof Ionicons.glyphMap;
  chargement?: boolean;
  desactive?: boolean;
  ton?: 'vert' | 'encre';
}) {
  const fond = ton === 'vert' ? CP.vert : CP.encre;
  if (chargement) {
    return <Bouton titre={titre} onPress={onPress} chargement style={{ backgroundColor: fond, borderRadius: 28, minHeight: 54 }} />;
  }
  return (
    <Pressionnable
      accessibilityRole="button"
      accessibilityLabel={titre}
      disabled={desactive}
      onPress={onPress}
      style={[styles.actionPrincipale, { backgroundColor: fond }, desactive && { opacity: 0.45 }]}
    >
      {icone ? <Ionicons name={icone} size={20} color="#FFFFFF" /> : null}
      <Text style={styles.actionPrincipaleTexte}>{titre}</Text>
    </Pressionnable>
  );
}

export function useMaintenant() {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => { if (AppState.currentState === 'active') setMaintenant(Date.now()); }, 1000);
    return () => clearInterval(timer);
  }, []));
  return maintenant;
}

export function dureeLisible(secondes: number) {
  const s = Math.max(0, Math.floor(secondes));
  const m = Math.floor(s / 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h${String(m % 60).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function MinuteurCommande({ depuis, echeance, maintenant, compact = false }: { depuis: string; echeance?: string | null; maintenant: number; compact?: boolean }) {
  const secondes = ((echeance ? Date.parse(echeance) : maintenant) - (echeance ? maintenant : Date.parse(depuis))) / 1000;
  const enRetard = !!echeance && secondes < 0;
  const attenteLongue = !echeance && secondes >= 180;
  const alerte = enRetard || attenteLongue;
  const prefixe = echeance ? (enRetard ? 'Retard ' : 'Prête dans ') : 'Attente ';
  return (
    <View style={[styles.minuteurPilule, alerte ? { backgroundColor: CP.erreurClair } : { backgroundColor: CP.ambreClair }, compact && { paddingVertical: 4, paddingHorizontal: 9 }]}>
      <Ionicons name="time-outline" size={13} color={alerte ? CP.erreur : CP.ambreFonce} />
      <Text style={[styles.minuteurTexte, { color: alerte ? CP.erreur : CP.ambreFonce }]}>
        {prefixe}{dureeLisible(Math.abs(secondes))}
      </Text>
    </View>
  );
}

export function PointDirect({ actif, surAmbre = false }: { actif: boolean; surAmbre?: boolean }) {
  const reduit = useMouvementReduit();
  const [opacite] = useState(() => new Animated.Value(1));
  useEffect(() => {
    opacite.setValue(1);
    if (!actif || reduit) return;
    const boucle = Animated.loop(Animated.sequence([
      Animated.timing(opacite, { toValue: 0.35, duration: 1100, useNativeDriver: true }),
      Animated.timing(opacite, { toValue: 1, duration: 1100, useNativeDriver: true }),
    ]));
    boucle.start();
    return () => boucle.stop();
  }, [actif, reduit, opacite]);
  return (
    <View style={[styles.directPilule, surAmbre && { backgroundColor: 'rgba(255,244,214,0.85)' }]} accessibilityLiveRegion="polite">
      <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: actif ? CP.vert : CP.ambreFonce, opacity: opacite }} />
      <Text style={[styles.directTexte, { color: CP.encre }]}>{actif ? 'Direct' : 'Auto 30 s'}</Text>
    </View>
  );
}

export function dateCourteFr(isoDate: string): string {
  const d = new Date(isoDate + 'T12:00:00Z');
  if (!Number.isFinite(d.getTime())) return isoDate;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Compatibilite si un theme externe est passe */
export type { Theme };

const styles = StyleSheet.create({
  erreurCarte: { backgroundColor: CP.erreurClair, padding: 14, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  erreurLigne: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 180 },
  erreurTexte: { color: CP.erreur, fontSize: 14, lineHeight: 20, flex: 1, fontWeight: '600' },
  erreurBouton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: CP.surface, paddingHorizontal: 14, minHeight: 44, borderRadius: 999 },
  erreurBoutonTexte: { color: CP.encre, fontFamily: FP.fort, fontSize: 13.5 },
  squeletteCarte: { backgroundColor: CP.surface, borderRadius: 22, padding: 18, gap: 10 },
  etatVide: { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 24, backgroundColor: CP.surface, borderRadius: 24 },
  etatDisque: { width: 64, height: 64, borderRadius: 32, backgroundColor: CP.ambreClair, alignItems: 'center', justifyContent: 'center' },
  etatTitre: { fontFamily: FP.titre, fontSize: 20, color: CP.encre, textAlign: 'center', letterSpacing: -0.3 },
  etatTexte: { fontSize: 14.5, lineHeight: 21, color: CP.doux, textAlign: 'center', maxWidth: 280 },
  actionPrincipale: { minHeight: 54, borderRadius: 28, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionPrincipaleTexte: { color: '#FFFFFF', fontFamily: FP.fort, fontSize: 15.5 },
  minuteurPilule: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, alignSelf: 'flex-start' },
  minuteurTexte: { fontSize: 12.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  directPilule: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: CP.surface },
  directTexte: { fontSize: 12, fontFamily: FP.fort },
});
