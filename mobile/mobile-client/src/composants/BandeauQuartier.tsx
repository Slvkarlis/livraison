import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api, Pressionnable, useNotificationsTempsReel, type GroupeQuartierProche } from '@fleetpulse/shared';

const VIOLET = '#5B2BC2';

/** Un clic sur l'invitation vaut choix du quartier : la page commerce s'ouvre avec « Livraison de quartier » déjà cochée. */
const rejoindre = (commerceId: number) => router.push({ pathname: '/commerce/[id]', params: { id: String(commerceId), quartier: '1' } });

/**
 * Groupes de quartier ouverts pres de l'adresse. L'adresse choisie prime ; sinon la premiere adresse enregistree.
 * `compact` : une ligne par groupe (accueil), sinon la carte explicative (page commerce).
 */
export function BandeauQuartier({ adresseId, commerceId, compact, onGroupes }: {
  adresseId?: number | null; commerceId?: number; compact?: boolean; onGroupes?: (nombre: number) => void;
}) {
  const [groupes, setGroupes] = useState<GroupeQuartierProche[]>([]);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [erreur, setErreur] = useState<string | null>(null);
  const charger = useCallback(async () => {
    try {
      const adresse = adresseId === null ? null : adresseId ?? (await api.adresses())[0]?.id;
      const liste = adresse ? await api.groupesQuartierProches(adresse) : [];
      setGroupes(liste); setErreur(null);
      onGroupes?.(liste.filter(g => !commerceId || g.commerceId === commerceId).length);
    } catch (e) { setErreur((e as Error).message); }
  }, [adresseId, commerceId, onGroupes]);
  useFocusEffect(useCallback(() => {
    void charger(); const rafraichir = setInterval(() => void charger(), 15000);
    const compte = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => { clearInterval(rafraichir); clearInterval(compte); };
  }, [charger]));
  useNotificationsTempsReel(() => { void charger(); });
  const accessibles = groupes.filter(g => (!commerceId || g.commerceId === commerceId) && Date.parse(g.expiration) > maintenant);
  if (adresseId === null || (!accessibles.length && !erreur)) return null;
  return <View style={{ gap: 8, marginTop: 12, marginBottom: compact ? 0 : 12 }}>
    {erreur ? <Pressionnable onPress={() => void charger()} accessibilityRole="button"><Text style={{ color: VIOLET }}>Quartier indisponible · Réessayer</Text></Pressionnable> : null}
    {accessibles.map(g => {
      const secondes = Math.max(0, Math.ceil((Date.parse(g.expiration) - maintenant) / 1000));
      const reduction = g.reduction === 1 ? 'Livraison offerte' : `Livraison −${Math.round(g.reduction * 100)} %`;
      const reste = `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;
      if (compact) return <Pressionnable key={g.id} accessibilityRole="button" onPress={() => rejoindre(g.commerceId)}
        accessibilityLabel={`Livraison de quartier ouverte chez ${g.commerce}, ${reduction}, ${reste} restantes`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#EFE9FF', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 12, minHeight: 56 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: VIOLET, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="people" size={18} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: 'Nunito_800ExtraBold', color: '#2E1470', fontSize: 15 }}>Quartier ouvert · {g.commerce}</Text>
          <Text numberOfLines={1} style={{ color: VIOLET, fontWeight: '700', fontSize: 13 }}>{reduction} · encore {reste}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={VIOLET} />
      </Pressionnable>;
      return <Pressionnable key={g.id} accessibilityRole="button" onPress={() => rejoindre(g.commerceId)}
        style={{ backgroundColor: '#EFE9FF', borderRadius: 20, padding: 16, gap: 5 }}>
        <Text style={{ color: '#2E1470', fontFamily: 'Nunito_900Black', fontSize: 17 }}>Livraison de quartier</Text>
        <Text style={{ color: '#3B1F86' }}>{g.commerce} · {g.nbMembres} voisin{g.nbMembres > 1 ? 's' : ''}</Text>
        <Text style={{ color: VIOLET, fontWeight: '700' }}>{reduction} · {reste} restantes</Text>
        <Text style={{ color: '#3B1F86', lineHeight: 19 }}>Livraison de quartier déjà choisie : ajoutez vos articles puis commandez pour rejoindre le groupe.</Text>
      </Pressionnable>;
    })}
  </View>;
}
