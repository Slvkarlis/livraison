import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, type ModeLivraison } from '@fleetpulse/shared';
import { C, F } from './client/ui';
import { Pressable, Text, View } from 'react-native';

/** Un choix par commande. Ouvrir l'invitation d'un groupe présélectionne le quartier ; le client peut repasser en privée. */
export function ChoixLivraison({ mode, quartierActif, desactive, onChanger }: {
  mode: ModeLivraison; quartierActif: boolean; desactive: boolean; onChanger: (mode: ModeLivraison) => void;
}) {
  const t = useTheme();
  return <View style={{ gap: 10, marginVertical: 10 }}>
    <Text accessibilityRole="header" style={{ fontFamily: F.titre, fontSize: 20, color: C.encre, letterSpacing: -0.3 }}>Mode de livraison</Text>
    {([
      { valeur: 'PRIVEE', titre: 'Livraison privée', description: 'Sans groupe de voisins, frais de livraison normaux. Le coursier peut passer par d’autres commerces proches, dans l’ordre le plus rapide.', icone: 'person-outline' },
      { valeur: 'QUARTIER', titre: 'Livraison de quartier', description: 'Je partage le trajet avec mes voisins chez le même commerce. Une courte attente permet de réduire les frais si des voisins participent.', icone: 'people-outline' },
    ] as const).map(option => {
      const selectionnee = mode === option.valeur;
      const indisponible = desactive || (option.valeur === 'QUARTIER' && !quartierActif);
      // Le violet reste reserve au quartier ; la livraison privee prend l'ambre FleetPulse.
      const [accent, fond] = option.valeur === 'QUARTIER' ? [C.violet, C.violetClair] : [C.ambreFonce, C.ambreClair];
      return <Pressable key={option.valeur} accessibilityRole="radio" accessibilityLabel={option.titre}
        aria-checked={selectionnee} aria-disabled={indisponible}
        accessibilityState={{ checked: selectionnee, disabled: indisponible }} disabled={indisponible}
        onPress={() => onChanger(option.valeur)}
        style={{ padding: 15, borderRadius: 18, borderWidth: 2, borderColor: selectionnee ? accent : t.bordure,
          backgroundColor: selectionnee ? fond : t.surfaceAlt, opacity: indisponible ? .55 : 1, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name={option.icone} size={23} color={selectionnee ? accent : t.secondaire} />
          <Text style={{ flex: 1, color: C.encre, fontFamily: F.fort, fontSize: 16 }}>{option.titre}</Text>
          <Ionicons name={selectionnee ? 'radio-button-on' : 'radio-button-off'} size={23} color={selectionnee ? accent : t.secondaire} />
        </View>
                <Text style={{ color: selectionnee ? '#4A4238' : t.secondaire, lineHeight: 20 }}>{option.description}</Text>
        {option.valeur === 'QUARTIER' && !quartierActif ? <Text style={{ color: t.secondaire }}>Option indisponible pour ce commerce.</Text> : null}
      </Pressable>;
    })}
    {mode === 'QUARTIER' ? <Text style={{ color: C.violet, lineHeight: 20 }}>Un groupe compatible sera rejoint, ou un nouveau groupe sera proposé à vos voisins. Sans autre participant, les frais restent ceux du devis. Chaque voisin choisit aussi cette option.</Text> : null}
  </View>;
}
