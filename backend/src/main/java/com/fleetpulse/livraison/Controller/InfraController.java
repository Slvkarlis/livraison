package com.fleetpulse.livraison.Controller;

import com.fleetpulse.livraison.Config.RedisFleetPulse;
import com.fleetpulse.livraison.Service.Interface.MeteoService;
import com.fleetpulse.livraison.Service.Interface.ServiceIa;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Etat des services facultatifs : utile avant une demonstration (docs/SOUTENANCE.md, liste de controle). */
@RestController @PreAuthorize("hasRole('OPERATIONS')")
@Tag(name = "Infrastructure", description = "État des services facultatifs (Redis, IA, météo) et du mode de repli.")
public class InfraController {
    @Autowired private RedisFleetPulse redis;
    @Autowired private ServiceIa ia;
    @Autowired private MeteoService meteo;

    @GetMapping("/api/admin/infra")
    @Operation(summary = "État de Redis, du service d'IA et de la météo", description = "Redis : ACTIF, REPLI (ne répond pas, mémoire/MySQL utilisés) ou DESACTIVE. IA et météo : configurés ou non ; sans eux, règles Java et pluie = 0.")
    public Map<String, Object> etat() {
        RedisFleetPulse.Etat r = redis.etat();
        return Map.of("redis", Map.of("statut", r.statut(), "detail", r.detail()),
                "ia", Map.of("configure", ia.actif()),
                "meteo", Map.of("active", meteo.actif()));
    }
}
