package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Service.EstimationArrivee.Point;
import com.fleetpulse.livraison.Service.SimulationQuartier;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** US-518 : simulateur de regroupement. */
public interface SimulateurLots {
    record Commande(Long id, Long zoneId, Point commerce, Point client) { }

    @io.swagger.v3.oas.annotations.media.Schema(name = "ScenarioLots")
    public record Scenario(Point depart, double vitesseKmh, List<Commande> commandes, Map<Long, Set<Long>> voisines) { }

    record Bilan(int tournees, double km, double minutes) { }

    record Combinaison(double rayonKm, int fenetreMin, Bilan lots, double economieKmPct, double economieMinPct) { }

    @io.swagger.v3.oas.annotations.media.Schema(name = "ResultatLots")
    public record Resultat(Bilan unitaire, List<Combinaison> combinaisons, Combinaison recommandee) { }

    SimulationQuartier.Comparaison comparerQuartier(SimulationQuartier.Scenario scenario);

    Resultat simuler(Scenario s);
}
