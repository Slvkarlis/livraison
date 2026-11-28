import Ionicons from '@expo/vector-icons/Ionicons';
import {
  LIBELLES_AFFECTATION,
  MessageErreur,
  Pressionnable,
  api,
  useConfiguration,
  zonesEnVigueur,
  type Disponibilite,
  type Position,
} from '@fleetpulse/shared';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../../theme';
import { POSITIONS_DEMO, positionActuelle } from '../position';
import { BoutonAction, CarteBlanche, Etiquette } from '../uiLivreur';

// US-2B8 : le coursier active ou met en pause son service en une touche claire
export function CarteDisponibilite({
  disponibilite,
  onChange,
}: {
  disponibilite: Disponibilite;
  onChange: (maj: Disponibilite) => void;
}) {
  const { demonstration } = useConfiguration();
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [demoOuverte, setDemoOuverte] = useState(false);
  const zones = zonesEnVigueur(disponibilite);
  const enService = disponibilite.disponible;

  async function executer(action: () => Promise<Disponibilite>) {
    setEnvoi(true);
    setErreur(null);
    try {
      onChange(await action());
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Action impossible.');
    } finally {
      setEnvoi(false);
    }
  }

  const devenirDisponible = (position?: Position) =>
    executer(async () => api.seDeclarerDisponible(position ?? (await positionActuelle())));

  return (
    <CarteBlanche style={[styles.carte, enService && styles.carteEnService]}>
      <View style={styles.ligneStatut}>
        <View style={[styles.iconeStatut, { backgroundColor: enService ? C.vertClair : C.ambreClair }]}>
          <Ionicons
            name={enService ? 'radio-button-on' : 'moon-outline'}
            size={22}
            color={enService ? C.vert : C.ambreFonce}
          />
        </View>
        <View style={styles.corpsStatut}>
          <Text style={styles.titreStatut}>{enService ? 'En service' : 'Hors service'}</Text>
          <Text style={styles.sousStatut}>
            {enService
              ? 'Prêt à recevoir les offres de vos zones'
              : zones.length
                ? 'Activez votre service pour recevoir des courses'
                : 'Aucune zone affectée — contactez votre responsable'}
          </Text>
        </View>
        {enService ? (
          <Pressionnable
            accessibilityRole="button"
            accessibilityLabel="Me déclarer indisponible"
            disabled={envoi}
            onPress={() => void executer(() => api.seDeclarerIndisponible())}
            style={styles.boutonPause}
          >
            {envoi ? (
              <ActivityIndicator size="small" color={C.encre} />
            ) : (
              <>
                <Ionicons name="pause" size={14} color={C.encre} />
                <Text style={styles.boutonPauseTexte}>Pause</Text>
              </>
            )}
          </Pressionnable>
        ) : null}
      </View>

      {zones.length > 0 ? (
        <View style={styles.zones}>
          {zones.map((z) => (
            <Etiquette
              key={`${z.type}-${z.nom}`}
              icone="location"
              texte={`${z.nom}${z.type === 'TEMPORAIRE' ? ' · Renfort' : z.type === 'SECONDAIRE' ? ` · ${LIBELLES_AFFECTATION[z.type]}` : ''}`}
              ton={z.type === 'TEMPORAIRE' ? 'ambre' : 'neutre'}
            />
          ))}
        </View>
      ) : null}

      <MessageErreur message={erreur} />

      {!enService ? (
        <View style={styles.zoneAction}>
          <BoutonAction
            titre="Démarrer mon service"
            icone="power"
            ton="engagement"
            chargement={envoi}
            desactive={!zones.length}
            onPress={() => void devenirDisponible()}
          />
          {demonstration && zones.length > 0 ? (
            <View style={styles.blocDemo}>
              <Pressionnable
                accessibilityRole="button"
                accessibilityLabel="Simuler une position de départ"
                onPress={() => setDemoOuverte((v) => !v)}
                style={styles.lienDemo}
              >
                <Ionicons name="flask-outline" size={15} color={C.ambreFonce} />
                <Text style={styles.lienDemoTexte}>Position simulée (démo)</Text>
                <Ionicons name={demoOuverte ? 'chevron-up' : 'chevron-down'} size={15} color={C.ambreFonce} />
              </Pressionnable>
              {demoOuverte ? (
                <View style={styles.choixDemo}>
                  {POSITIONS_DEMO.map((p) => (
                    <Pressionnable
                      key={p.libelle}
                      accessibilityRole="button"
                      disabled={envoi}
                      onPress={() => void devenirDisponible(p.position)}
                      style={styles.puceDemo}
                    >
                      <Ionicons name="navigate-outline" size={13} color={C.encre} />
                      <Text style={styles.puceDemoTexte}>{p.libelle}</Text>
                    </Pressionnable>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </CarteBlanche>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: 12,
  },
  carteEnService: {
    borderColor: '#CBE8D6',
    borderWidth: 1.5,
  },
  ligneStatut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconeStatut: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corpsStatut: {
    flex: 1,
    gap: 2,
  },
  titreStatut: {
    fontFamily: F.titre,
    fontWeight: '900',
    fontSize: 18,
    color: C.encre,
    letterSpacing: -0.3,
  },
  sousStatut: {
    fontSize: 13.5,
    color: C.doux,
    lineHeight: 18,
  },
  boutonPause: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: C.fond,
    borderWidth: 1,
    borderColor: C.ligne,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  boutonPauseTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13.5,
    color: C.encre,
  },
  zones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  zoneAction: {
    gap: 10,
    marginTop: 2,
  },
  blocDemo: {
    alignItems: 'center',
    gap: 8,
  },
  lienDemo: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  lienDemoTexte: {
    fontFamily: F.fort,
    fontWeight: '700',
    fontSize: 13,
    color: C.ambreFonce,
  },
  choixDemo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  puceDemo: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: C.ambreClair,
  },
  puceDemoTexte: {
    fontFamily: F.fort,
    fontWeight: '800',
    fontSize: 13,
    color: C.encre,
  },
});
