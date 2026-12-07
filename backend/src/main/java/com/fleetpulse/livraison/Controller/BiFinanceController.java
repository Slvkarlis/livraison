package com.fleetpulse.livraison.Controller;

import com.fleetpulse.livraison.Dto.BiDto.FinanceVue;
import com.fleetpulse.livraison.Service.*;
import com.fleetpulse.livraison.Service.Interface.BiFinanceService;
import com.fleetpulse.livraison.Service.Interface.BiGraphesFinanceService;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/admin/finance/bi") @PreAuthorize("hasRole('FINANCE')")
@io.swagger.v3.oas.annotations.tags.Tag(name = "BI Finance", description = "Agrégats du ledger et état actuel des encaissements ; FINANCE ou administrateur principal.")
public class BiFinanceController {
    @Autowired private BiFinanceService service;
    @Autowired private BiGraphesFinanceService graphes;

    @GetMapping("/graphes")
    @io.swagger.v3.oas.annotations.Operation(summary = "Séries des graphiques BI Finance",
            description = "Série quotidienne sur la période (7, 28 ou 56 jours, se terminant à « fin », aujourd'hui par défaut) et la période précédente de même longueur : volume d'affaires, revenus, commandes livrées, créées et refusées, par zone, par commerce et par heure de commande. Annotations : jours fériés et jours de pluie. État actuel : cash détenu par coursier, écarts de dépôt des 8 dernières semaines.")
    public BiGraphesFinanceService.GraphesFinance graphes(@RequestParam(required = false) Integer periode, @RequestParam(required = false) LocalDate fin) {
        return graphes.graphes(periode, fin);
    }
    @GetMapping
    @io.swagger.v3.oas.annotations.Operation(summary = "Consulter le dashboard Finance", description = "Flux par date d'écriture : GMV articles, commissions, marge frais moins rémunérations, paiements enregistrés. Soldes actuels pour la cohorte livrée sur la période : cash non déposé, reversements éligibles et rémunérations en attente. Dates incluses Africa/Tunis, 366 jours maximum.")
    public FinanceVue dashboard(@RequestParam(required = false) LocalDate debut, @RequestParam(required = false) LocalDate fin) {
        return service.dashboard(PeriodeBi.de(debut, fin));
    }
}
