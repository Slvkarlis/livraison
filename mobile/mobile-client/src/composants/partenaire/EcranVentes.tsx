import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Bouton,
  Champ,
  EntreeAnimee,
  Pressionnable,
  api,
  formatMontant,
  jourTunis,
  useEvenementsCommandes,
  useMouvementReduit,
  verifierPeriodeBi,
  type VentesPartenaire,
} from '@fleetpulse/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Rect } from 'react-native-svg';
import { Plat, sujetDuPlat } from '../client/illustrations';
import {
  ActionPrincipale,
  CP,
  ErreurPartenaire,
  EtatPartenaire,
  FP,
  SquelettePartenaire,
  dateCourteFr,
  useRessourcePartenaire,
} from './InterfacePartenaire';
import { Puce } from './Puce';

type Selection = 1 | 7 | 30 | { debut: string; fin: string };
type JourVentes = { jour: string; montant: number };

function decaler(jour: string, jours: number) {
  const d = new Date(jour + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

function periodeSelection(selection: Selection) {
  const fin = jourTunis();
  return typeof selection === 'number' ? { debut: decaler(fin, 1 - selection), fin } : selection;
}

async function lireSerie(jours: string[]): Promise<JourVentes[]> {
  const resultats: JourVentes[] = [];
  for (let i = 0; i < jours.length; i += 4) {
    resultats.push(
      ...(await Promise.all(
        jours.slice(i, i + 4).map(async jour => ({
          jour,
          montant: (await api.ventesPartenaire(jour, jour)).chiffreAffaires,
        })),
      )),
    );
  }
  return resultats;
}

export default function EcranVentes() {
  const insets = useSafeAreaInsets();
  const [selection, setSelection] = useState<Selection>(1);
  const [dates, setDates] = useState(false);
  const [debut, setDebut] = useState(() => jourTunis());
  const [fin, setFin] = useState(() => jourTunis());
  const [erreurDates, setErreurDates] = useState<string | null>(null);

  const lire = useCallback(async () => {
    const periode = periodeSelection(selection);
    const nombreJours = Math.round((Date.parse(periode.fin) - Date.parse(periode.debut)) / 86400000) + 1;
    const precedente = { debut: decaler(periode.debut, -nombreJours), fin: decaler(periode.debut, -1) };
    const jours = Math.min(30, nombreJours === 1 ? 7 : nombreJours);
    const [actuelles, precedentes, serie] = await Promise.all([
      api.ventesPartenaire(periode.debut, periode.fin),
      api.ventesPartenaire(precedente.debut, precedente.fin),
      lireSerie(Array.from({ length: jours }, (_, i) => decaler(periode.fin, i - jours + 1))),
    ]);
    return { actuelles, precedentes, serie, periode, precedente };
  }, [selection]);

  const r = useRessourcePartenaire(lire, 120000);
  const donnees = r.donnees;
  const rafraichir = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (rafraichir.current) clearTimeout(rafraichir.current); }, []);
  useEvenementsCommandes(() => {
    if (rafraichir.current) clearTimeout(rafraichir.current);
    rafraichir.current = setTimeout(() => { void r.charger(); }, 700);
  });

  return (
    <View style={[styles.page, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        contentContainerStyle={styles.contenu}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={r.chargement && !!donnees}
            onRefresh={() => void r.charger()}
            tintColor={CP.ambreFonce}
          />
        }
      >
        <View>
          <Text accessibilityRole="header" style={styles.titre}>Mes ventes</Text>
          <Text style={styles.sousTitre}>Articles livrés · hors frais de livraison</Text>
        </View>

        {/* Sélecteur de période sur une seule ligne claire */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {([1, 7, 30] as const).map(n => (
            <Puce
              key={n}
              libelle={n === 1 ? 'Aujourd’hui' : `${n} jours`}
              actif={selection === n && !dates}
              onPress={() => { setSelection(n); setDates(false); setErreurDates(null); }}
            />
          ))}
          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel={dates ? 'Masquer les dates personnalisées' : 'Choisir des dates'}
            onPress={() => setDates(!dates)}
            style={[styles.puceDates, (dates || typeof selection === 'object') && styles.puceDatesActive]}
          >
            <Ionicons name="calendar-outline" size={16} color={dates || typeof selection === 'object' ? '#FFFFFF' : CP.encre} />
            <Text style={[styles.puceDatesTexte, (dates || typeof selection === 'object') && { color: '#FFFFFF' }]}>Dates</Text>
          </Pressionnable>
        </ScrollView>

        {dates ? (
          <View style={styles.carte}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Champ libelle="Du (AAAA-MM-JJ)" value={debut} onChangeText={setDebut} maxLength={10} />
              </View>
              <View style={{ flex: 1 }}>
                <Champ libelle="Au inclus (AAAA-MM-JJ)" value={fin} onChangeText={setFin} maxLength={10} />
              </View>
            </View>
            <ActionPrincipale
              titre="Appliquer les dates"
              icone="checkmark"
              ton="encre"
              onPress={() => {
                const erreur = verifierPeriodeBi(debut, fin);
                setErreurDates(erreur);
                if (!erreur) { setSelection({ debut, fin }); setDates(false); }
              }}
            />
          </View>
        ) : null}

        <ErreurPartenaire
          message={r.erreur ?? erreurDates}
          horsConnexion={r.horsConnexion}
          reessayer={() => { setErreurDates(null); void r.charger(); }}
        />

        {!donnees && r.chargement ? (
          <SquelettePartenaire />
        ) : donnees ? (
          <>
            {/* Carte héro unifiée : Chiffre d'affaires + Commandes + Panier moyen */}
            <View style={styles.carteHero}>
              <View style={styles.heroHaut}>
                <Text accessibilityLiveRegion="polite" style={styles.heroPeriode}>
                  {donnees.periode.debut === donnees.periode.fin
                    ? dateCourteFr(donnees.periode.debut)
                    : `Du ${donnees.periode.debut} au ${donnees.periode.fin}`}
                  {r.chargement ? ' · actualisation…' : ''}
                </Text>
                <View style={styles.variationPilule}>
                  <Text style={styles.variationTexte}>
                    {variation(donnees.actuelles.chiffreAffaires, donnees.precedentes.chiffreAffaires)}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 2 }}>
                <Text style={styles.heroLabel}>Chiffre d’affaires</Text>
                <CompteurVentes valeur={donnees.actuelles.chiffreAffaires} />
              </View>

              <View style={styles.heroBas}>
                <View style={styles.kpiCol}>
                  <Text style={styles.kpiValeur}>{donnees.actuelles.commandes}</Text>
                  <Text style={styles.kpiLabel}>commandes livrées</Text>
                </View>
                <View style={styles.kpiSep} />
                <View style={styles.kpiCol}>
                  <Text style={styles.kpiValeur}>
                    {formatMontant(donnees.actuelles.commandes ? donnees.actuelles.chiffreAffaires / donnees.actuelles.commandes : 0)}
                  </Text>
                  <Text style={styles.kpiLabel}>panier moyen</Text>
                </View>
              </View>
            </View>

            {/* Graphique épuré avec barres sur fond repère */}
            <View style={styles.carte}>
              <View style={styles.sectionEntete}>
                <View>
                  <Text accessibilityRole="header" style={styles.sectionTitre}>Ventes par jour</Text>
                  <Text style={styles.sectionSous}>{donnees.serie.length} derniers jours · en DT</Text>
                </View>
                <View style={styles.maxBadge}>
                  <Text style={styles.maxTexte}>
                    Pic {formatMontant(Math.max(...donnees.serie.map(j => j.montant), 0))}
                  </Text>
                </View>
              </View>
              <GraphiqueVentes serie={donnees.serie} />
            </View>

            {!donnees.actuelles.commandes ? (
              <EtatPartenaire
                icone="bar-chart-outline"
                titre="Aucune vente sur cette période"
                texte="Vos commandes livrées s’afficheront ici dès la prochaine remise."
                action={<Bouton titre="Voir les 30 derniers jours" variante="secondaire" onPress={() => setSelection(30)} />}
              />
            ) : (
              <MeilleursProduits ventes={donnees.actuelles} />
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function variation(valeur: number, avant: number) {
  if (avant === 0) return valeur === 0 ? 'Stable' : 'Nouveau';
  const pct = Math.abs(((valeur - avant) / avant) * 100).toLocaleString('fr-TN', { maximumFractionDigits: 1 });
  return `${valeur >= avant ? '+' : '−'}${pct} %`;
}

function CompteurVentes({ valeur }: { valeur: number }) {
  const reduit = useMouvementReduit();
  const [nombre, setNombre] = useState(0);
  const [compteur] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduit) return;
    const ecoute = compteur.addListener(e => setNombre(e.value));
    compteur.setValue(0);
    const animation = Animated.timing(compteur, { toValue: valeur, duration: 420, useNativeDriver: false });
    animation.start();
    return () => { animation.stop(); compteur.removeListener(ecoute); };
  }, [valeur, reduit, compteur]);
  return (
    <Text accessibilityLabel={`Chiffre d’affaires ${formatMontant(valeur)}`} style={styles.heroMontant}>
      {formatMontant(reduit ? valeur : nombre)}
    </Text>
  );
}

function GraphiqueVentes({ serie }: { serie: JourVentes[] }) {
  const largeur = 320;
  const hauteur = 132;
  const maximum = Math.max(1, ...serie.map(j => j.montant));
  const pas = largeur / serie.length;
  const largeurBarre = Math.max(6, Math.min(28, pas - 8));

  return (
    <View style={{ gap: 8 }}>
      <View accessible accessibilityLabel={serie.map(j => `${j.jour} : ${formatMontant(j.montant)}`).join('. ')}>
        <Svg width="100%" height={hauteur} viewBox={`0 0 ${largeur} ${hauteur}`}>
          {serie.map((j, i) => {
            const x = i * pas + (pas - largeurBarre) / 2;
            const h = Math.max(j.montant > 0 ? 8 : 0, (j.montant / maximum) * (hauteur - 8));
            const dernier = i === serie.length - 1;
            return (
              <G key={j.jour}>
                <Rect x={x} y={4} width={largeurBarre} height={hauteur - 6} rx={Math.min(8, largeurBarre / 2)} fill={CP.fond} />
                {h > 0 ? (
                  <Rect
                    x={x}
                    y={hauteur - 2 - h}
                    width={largeurBarre}
                    height={h}
                    rx={Math.min(8, largeurBarre / 2)}
                    fill={dernier ? CP.encre : CP.ambre}
                  />
                ) : null}
              </G>
            );
          })}
        </Svg>
      </View>
      <View style={styles.axeJours}>
        <Text style={styles.axeTexte}>{dateCourteFr(serie[0]?.jour ?? '')}</Text>
        <Text style={styles.axeLegende}>Dernière barre : aujourd’hui / fin de période</Text>
        <Text style={styles.axeTexte}>{dateCourteFr(serie.at(-1)?.jour ?? '')}</Text>
      </View>
    </View>
  );
}

function MeilleursProduits({ ventes }: { ventes: VentesPartenaire }) {
  if (!ventes.meilleursProduits.length) return null;
  const maxCa = Math.max(1, ...ventes.meilleursProduits.map(p => p.chiffreAffaires));

  return (
    <View style={styles.carte}>
      <Text accessibilityRole="header" style={styles.sectionTitre}>Produits les plus vendus</Text>
      <View style={{ gap: 14 }}>
        {ventes.meilleursProduits.map((p, i) => (
          <EntreeAnimee key={p.id} rang={i}>
            <View style={styles.ligneTopProduit}>
              <View style={[styles.rangBadge, i === 0 && { backgroundColor: CP.ambre }]}>
                <Text style={styles.rangTexte}>{i + 1}</Text>
              </View>
              <View style={styles.visuelMini}>
                <Plat sujet={sujetDuPlat(p.nom)} taille={34} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.topHaut}>
                  <Text style={styles.topNom} numberOfLines={1}>{p.nom}</Text>
                  <Text style={styles.topMontant}>{formatMontant(p.chiffreAffaires)}</Text>
                </View>
                <View style={styles.topBas}>
                  <View style={styles.jaugePiste}>
                    <View style={[styles.jaugeBarre, { width: `${Math.max(8, Math.round((p.chiffreAffaires / maxCa) * 100))}%` }]} />
                  </View>
                  <Text style={styles.topUnites}>{p.quantite} vendu{p.quantite > 1 ? 's' : ''}</Text>
                </View>
              </View>
            </View>
          </EntreeAnimee>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: CP.fond },
  contenu: { paddingHorizontal: 16, paddingBottom: 120, gap: 16 },
  titre: { fontFamily: FP.titre, fontSize: 28, color: CP.encre, letterSpacing: -0.6 },
  sousTitre: { fontSize: 13.5, color: CP.doux, marginTop: 2 },
  puceDates: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CP.ligne,
    backgroundColor: CP.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  puceDatesActive: { backgroundColor: CP.encre, borderColor: CP.encre },
  puceDatesTexte: { fontFamily: FP.fort, fontSize: 13.5, color: CP.encre },
  carteHero: {
    backgroundColor: CP.encre,
    borderRadius: 26,
    padding: 20,
    gap: 16,
  },
  heroHaut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroPeriode: { color: '#B9BCC2', fontSize: 13, fontWeight: '600', flex: 1 },
  variationPilule: { backgroundColor: 'rgba(242,178,51,0.18)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  variationTexte: { color: CP.ambre, fontFamily: FP.fort, fontSize: 12.5 },
  heroLabel: { color: '#B9BCC2', fontSize: 13 },
  heroMontant: { color: CP.ambre, fontFamily: FP.titre, fontSize: 34, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  heroBas: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    paddingTop: 14,
  },
  kpiCol: { flex: 1, gap: 2 },
  kpiSep: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.12)', marginHorizontal: 14 },
  kpiValeur: { color: '#FFFFFF', fontFamily: FP.titre, fontSize: 19, fontVariant: ['tabular-nums'] },
  kpiLabel: { color: '#B9BCC2', fontSize: 12 },
  carte: { backgroundColor: CP.surface, borderRadius: 22, padding: 16, gap: 14 },
  sectionEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitre: { fontFamily: FP.titre, fontSize: 18, color: CP.encre, letterSpacing: -0.2 },
  sectionSous: { fontSize: 12.5, color: CP.doux, marginTop: 1 },
  maxBadge: { backgroundColor: CP.ambreClair, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  maxTexte: { fontSize: 12, fontFamily: FP.fort, color: CP.ambreFonce, fontVariant: ['tabular-nums'] },
  axeJours: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  axeTexte: { fontSize: 12, fontWeight: '700', color: CP.doux },
  axeLegende: { fontSize: 11.5, color: CP.doux },
  ligneTopProduit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rangBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: CP.fond, alignItems: 'center', justifyContent: 'center' },
  rangTexte: { fontFamily: FP.fort, fontSize: 12.5, color: CP.encre },
  visuelMini: { width: 42, height: 42, borderRadius: 12, backgroundColor: CP.ambreClair, alignItems: 'center', justifyContent: 'center' },
  topHaut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topNom: { flex: 1, fontFamily: FP.fort, fontSize: 15, color: CP.encre },
  topMontant: { fontFamily: FP.fort, fontSize: 14, color: CP.encre, fontVariant: ['tabular-nums'] },
  topBas: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  jaugePiste: { flex: 1, height: 5, borderRadius: 3, backgroundColor: CP.fond, overflow: 'hidden' },
  jaugeBarre: { height: 5, borderRadius: 3, backgroundColor: CP.ambre },
  topUnites: { fontSize: 12, color: CP.doux, fontVariant: ['tabular-nums'] },
});
