package com.fleetpulse.livraison.Controller;

import com.fleetpulse.livraison.Dto.ProspectDto.*;
import com.fleetpulse.livraison.Model.enums.StatutProspect;
import com.fleetpulse.livraison.Service.Interface.PrevisionService;
import com.fleetpulse.livraison.Service.Interface.ProspectionService;
import com.fleetpulse.livraison.Service.Interface.ServiceIa;
import com.fleetpulse.livraison.Service.MarketplaceException;
import com.fleetpulse.livraison.Service.Interface.PrevisionService.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** Sprint 8 : prevision de demande (US-804, US-805) et prospection (US-801 a US-803), reserves a OPERATIONS. */
@RestController @PreAuthorize("hasRole('OPERATIONS')")
@Tag(name = "Prévisions et prospection", description = "Demande prévue par zone et créneau, alertes de sous-couverture, prospects classés par score.")
public class PrevisionController {
    private static final ZoneId FUSEAU = ZoneId.of("Africa/Tunis");
    @Autowired private PrevisionService previsions;
    @Autowired private ProspectionService prospection;
    @Autowired private com.fleetpulse.livraison.Service.Interface.DecouverteProspectsService decouverte;
    @Autowired private com.fleetpulse.livraison.Service.Interface.InvitationService invitations;
    @Autowired private ServiceIa ia;
    @Autowired private com.fleetpulse.livraison.Service.Interface.EntrepotService entrepot;

    @GetMapping("/api/admin/previsions")
    @Operation(summary = "Prévoir la demande d'un jour", description = "Commandes attendues par zone et par heure (10 h à 22 h). Source : service d'IA, ou moyenne historique si indisponible.")
    public List<Prevision> prevoir(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate jour) {
        return previsions.prevoir(jour == null ? LocalDate.now(FUSEAU) : jour);
    }

    @GetMapping("/api/admin/previsions/alertes")
    @Operation(summary = "Alertes de sous-couverture", description = "Créneaux où la demande prévue dépasse la capacité des coursiers disponibles, avec le renfort recommandé.")
    public List<AlerteCouverture> alertes(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate jour) {
        return previsions.alertes(jour == null ? LocalDate.now(FUSEAU) : jour);
    }

    @PostMapping("/api/admin/prospects/import")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Importer des commerces prospects", description = "Source autorisée obligatoire. Les lignes invalides sont renvoyées sans bloquer les autres.")
    public ImportVue importer(@RequestBody ImportRequest r) {
        ImportVue vue = prospection.importer(r);
        // Le score suit l'import : plus besoin de cliquer sur « Recalculer les scores »
        return vue.crees() == 0 ? vue : new ImportVue(vue.crees(), vue.erreurs(), prospection.scorer());
    }

    @GetMapping("/api/admin/prospects/decouverte")
    @Operation(summary = "État de la découverte automatique", description = "Dernière exécution (OpenStreetMap puis score par l'IA), progression si elle tourne, prochaine exécution planifiée.")
    public EtatDecouverte decouverte() { return decouverte.etat(); }

    @PostMapping("/api/admin/prospects/decouverte")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Lancer la découverte maintenant", description = "Explore chaque zone sur OpenStreetMap, ajoute les nouveaux commerces et les note. Tourne en arrière-plan : suivre GET /api/admin/prospects/decouverte.")
    public DecouverteVue lancerDecouverte() { return decouverte.lancer(com.fleetpulse.livraison.Model.DecouverteProspects.Declencheur.MANUEL); }

    @PostMapping("/api/admin/prospects/scoring")
    @Operation(summary = "Recalculer le score de potentiel", description = "Score 0 à 100 pour chaque prospect non clos. Modèle d'IA, ou règle lisible en repli.")
    public int scorer() { return prospection.scorer(); }

    @GetMapping("/api/admin/prospects")
    @Operation(summary = "Lister les prospects", description = "Triés par score décroissant. Filtre facultatif par statut.")
    public List<ProspectVue> lister(@RequestParam(required = false) StatutProspect statut) { return prospection.liste(statut); }

    @PutMapping("/api/admin/prospects/{id}/statut")
    @Operation(summary = "Changer le statut d'un prospect", description = "A_CONTACTER → CONTACTE → INTERESSE → INSCRIT ; REFUSE possible avant l'inscription (motif obligatoire).")
    public ProspectVue statut(@PathVariable Long id, @RequestBody ChangementStatut r) { return prospection.changerStatut(id, r); }

    @PostMapping("/api/admin/prospects/{id}/invitation/brouillon")
    @Operation(summary = "Proposer un email d'invitation", description = "Rédigé par l'IA (Gemini) à partir du nom, de la catégorie et du quartier ; email standard si l'IA est indisponible. Rien n'est envoyé.")
    public BrouillonInvitation brouillonInvitation(@PathVariable Long id) { return invitations.brouillon(id); }

    @PostMapping("/api/admin/prospects/{id}/invitation")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Envoyer l'email d'invitation", description = "Texte relu par le responsable. Le prospect passe à CONTACTE. En mode démonstration (par défaut), l'email part à l'adresse du responsable, jamais au commerce.")
    public InvitationVue envoyerInvitation(@PathVariable Long id, @RequestBody EnvoiInvitation r, java.security.Principal auteur) {
        return invitations.envoyer(id, r, auteur.getName());
    }

    @GetMapping("/api/admin/prospects/{id}/invitations")
    @Operation(summary = "Lister les emails envoyés à un prospect", description = "Du plus récent au plus ancien, avec le mode d'envoi (SIMULE, DEMO ou REEL).")
    public List<InvitationVue> invitations(@PathVariable Long id) { return invitations.historique(id); }

    @GetMapping("/api/admin/prospects/jeu")
    @Operation(summary = "Jeu d'entraînement du score", description = "Prospects dont l'issue est connue (inscrit ou refusé), format CONTRATS.md.")
    public List<LigneProspection> jeu() { return prospection.jeuProspection(); }

    @GetMapping("/api/admin/previsions/jeu-demande")
    @Operation(summary = "Jeu d'entraînement de la demande", description = "Une ligne par zone, date et heure ouverte, depuis la date donnée (90 jours par défaut).")
    public List<LigneDemande> jeuDemande(@RequestParam(required = false) Instant depuis) { return previsions.jeuDemande(depuis); }

    /** US-806 : reentraine un modele sur le jeu courant de l'entrepot. Si le service IA ne repond pas, rien n'est modifie. */
    @PostMapping("/api/admin/ia/reentrainer/{modele}")
    @Operation(summary = "Réentraîner un modèle d'IA", description = "modele = eta, demande ou prospection. Le jeu vient de l'entrepôt ; si le service IA ne répond pas ou si l'historique est insuffisant, le modèle actuel est conservé.")
    public Map<String, Object> reentrainer(@PathVariable String modele) {
        Object jeu = switch (modele) {
            case "eta" -> entrepot.jeuEta(null);
            case "demande" -> previsions.jeuDemande(null);
            case "prospection" -> prospection.jeuProspection();
            default -> throw new IllegalArgumentException("Modèle inconnu : eta, demande ou prospection.");
        };
        return ia.reentrainer(modele, jeu).orElseThrow(() -> MarketplaceException.conflit("Service IA indisponible : modèle non réentraîné."));
    }
}
