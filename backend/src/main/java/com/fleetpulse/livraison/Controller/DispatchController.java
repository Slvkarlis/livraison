package com.fleetpulse.livraison.Controller;

import com.fleetpulse.livraison.Dto.DispatchDto.*;
import com.fleetpulse.livraison.Service.Interface.DispatchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

// Sprint 4 (US-407) : supervision du dispatch par le responsable OPERATIONS
@RestController @RequestMapping("/api/admin/dispatch") @PreAuthorize("hasRole('OPERATIONS')")
@Tag(name = "Supervision du dispatch", description = "Commandes prêtes en attente, lots, offres et livreurs disponibles ; affectation forcée motivée et auditée.")
@ApiResponses({
    @ApiResponse(responseCode = "401", description = "Jeton absent, invalide ou expiré ; la réponse de sécurité peut être sans corps."),
    @ApiResponse(responseCode = "403", description = "Rôle insuffisant ou accès à une ressource non autorisée.")
})
public class DispatchController {
    @Autowired private DispatchService dispatch;
    @Autowired private com.fleetpulse.livraison.Repository.PartenaireRepository partenaires;
    @Autowired private com.fleetpulse.livraison.Service.Interface.PositionsTempsReel positions;

    @GetMapping("/coursiers-proches")
    @Operation(summary = "Coursiers proches d'un point", description = "Coursiers dont la dernière position (10 min au plus) est dans le rayon, du plus proche au plus loin. Index géographique Redis (GEOSEARCH) quand Redis est actif, sinon calcul sur MySQL ; le champ source l'indique. Voir docs/REDIS.md.")
    public java.util.List<com.fleetpulse.livraison.Service.Interface.PositionsTempsReel.Proche> coursiersProches(
            @org.springframework.web.bind.annotation.RequestParam double latitude, @org.springframework.web.bind.annotation.RequestParam double longitude,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "3") double rayonKm,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "10") int limite,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "true") boolean disponibles) {
        return positions.autour(latitude, longitude, rayonKm, limite, disponibles);
    }

    @GetMapping
    @Operation(summary = "Superviser le dispatch", description = "Commandes prêtes sans livreur (alerte au-delà du délai maximal de recherche), lots proposés ou en cours avec l'historique des offres, livreurs disponibles avec leur charge.")
    public SupervisionVue supervision() { return dispatch.supervision(); }

    @GetMapping("/partenaires")
    @Operation(summary = "Commerces sur la carte", description = "Partenaires géolocalisés (nom, catégorie, adresse, zone, ouvert) pour la carte de suivi du responsable. Lecture seule.")
    public java.util.List<PartenaireCarteVue> partenaires() {
        return partenaires.findAll().stream().filter(p -> p.getLatitude() != null && p.getLongitude() != null)
                .map(PartenaireCarteVue::from).toList();
    }

    @PutMapping("/commandes/{id}/forcer")
    @Operation(summary = "Forcer une assignation", description = "Commande PRETE sans livreur uniquement. livreurId et motif (5 à 300 caractères) obligatoires ; l'offre en cours est retirée, l'action est historisée et auditée (AFFECTATION_FORCEE).")
    @ApiResponse(responseCode = "409", description = "Commande déjà affectée ou livreur à sa charge maximale.")
    public SupervisionVue forcer(Authentication a, @PathVariable Long id, @RequestBody ForcerRequest r) {
        return dispatch.forcer(a.getName(), id, r);
    }

    @PostMapping("/cycle")
    @Operation(summary = "Lancer un cycle de dispatch", description = "Expire les offres échues puis propose les lots en attente, sans attendre le cycle périodique.")
    public CycleVue cycle() { return dispatch.cycle(); }
}
