package com.fleetpulse.livraison.Service.Interface;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Graphiques de la page BI Finance. */
public interface BiGraphesFinanceService {
    record Jour(String date, double gmv, double revenus, double commission, double marge, double frais, double remuneration,
                       int livrees, int creees, int refusees, int[] heures, Map<Long, Double> zones, Map<Long, Double> partenaires) { }

    record Evenement(String date, String type, String libelle, Double mm) { }

    @io.swagger.v3.oas.annotations.media.Schema(name = "ZoneGraphesFinance")
    public record ZoneVue(Long id, String nom) { }

    @io.swagger.v3.oas.annotations.media.Schema(name = "CommerceGraphesFinance")
    public record CommerceVue(Long id, String nom, String categorie, String zone) { }

    record CashCoursier(String nom, double cash, long heures) { }

    record EcartSemaine(String semaine, String lundi, double manque, double surplus, int depots, int avecEcart) { }

    record GraphesFinance(String fin, int periode, List<Jour> jours, List<Evenement> evenements, List<ZoneVue> zones,
                                 List<CommerceVue> partenaires, List<CashCoursier> coursiers, double seuilCash, List<EcartSemaine> ecarts) { }

    GraphesFinance graphes(Integer periode, LocalDate fin);
}
