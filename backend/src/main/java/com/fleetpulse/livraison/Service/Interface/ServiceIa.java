package com.fleetpulse.livraison.Service.Interface;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Client du service d'IA Python (dossier ia/, FastAPI) : regroupement en lots (US-403) et ETA predictive (US-406). */
public interface ServiceIa {
    // Contrat JSON partage avec ia/fleetpulse_ia/app.py
    record CaracteristiquesEta(Long partenaireId, int preparationAnnonceeMin, double distanceKm, double vitesseZoneKmh,
                                      int heure, int jourSemaine, int tailleLot, double pluieMm) {
        public CaracteristiquesEta(Long partenaireId, int preparationAnnonceeMin, double distanceKm, double vitesseZoneKmh,
                                   int heure, int jourSemaine, int tailleLot) {
            this(partenaireId, preparationAnnonceeMin, distanceKm, vitesseZoneKmh, heure, jourSemaine, tailleLot, 0);
        }
    }

    /** margeMin : marge de promesse calibree par le service (ETA + marge tenue ~8 fois sur 10) ; null si le modele n'en a pas. */
    record PredictionEta(double preparationMin, double trajetMin, String modele, Double margeMin) {
        public PredictionEta(double preparationMin, double trajetMin, String modele) { this(preparationMin, trajetMin, modele, null); }
    }

    record PositionIa(double latitude, double longitude) { }

    record CommandeIa(Long id, Long zoneId, PositionIa commerce, PositionIa client, long preteDepuisSecondes) { }

    record DemandeLots(List<CommandeIa> commandes, Map<String, List<Long>> voisines, double rayonKm, double vitesseKmh,
                              int aBordMaxMinutes) { }

    record LotIa(List<Long> commandes, List<String> itineraire) { }

    record ReponseLots(List<LotIa> lots, String moteur) { }

    // Sprint 8 : prevision de demande (US-804), score de prospection (US-802), reentrainement (US-806)
    /** Creneau a prevoir : la meteo annoncee et le jour ferie sont connus d'avance. */
    record CreneauIa(Long zoneId, String date, int heure, boolean ferie, double pluieMm) { }

    /** Commandes passees d'un creneau (les creneaux a 0 peuvent etre omis) : sert aux moyennes passees du modele. */
    record HistoriqueIa(Long zoneId, String date, int heure, int commandes) { }

    record RequeteDemande(List<CreneauIa> creneaux, List<HistoriqueIa> historique) { }

    /** bas / haut : fourchette a 80 % (le reel y tombe environ 8 fois sur 10). */
    record PrevisionIa(Long zoneId, String date, int heure, double commandesPrevues, Double bas, Double haut, String regle) { }

    record ReponsePrevisions(List<PrevisionIa> previsions, String modele) { }

    record ProspectIa(String categorie, double distanceClientsKm, int clientsZone, double couvertureZonePct, int concurrentsProches) { }

    record ScoreIa(double score, String modele) { }

    record ReponseScores(List<ScoreIa> scores, String modele) { }

    boolean actif();

    Optional<PredictionEta> predireEta(CaracteristiquesEta c);

    Optional<ReponseLots> proposerLots(DemandeLots demande);

    Optional<ReponsePrevisions> predireDemande(RequeteDemande requete);

    Optional<ReponseScores> scorerProspects(List<ProspectIa> prospects);

    Optional<Map<String, Object>> reentrainer(String modele, Object jeu);
}
