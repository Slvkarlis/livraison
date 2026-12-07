package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.JournalAuditResponse;
import com.fleetpulse.livraison.Model.Utilisateur;
import com.fleetpulse.livraison.Model.enums.ActionAudit;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;

/** Journal d'audit des actions sensibles (US-108). */
public interface AuditService {
    void enregistrer(ActionAudit action, Utilisateur cible, String details);

    void enregistrer(ActionAudit action, String cibleType, Long cibleId, String details);

    void enregistrerPar(String acteur, ActionAudit action, String cibleType, Long cibleId, String details);

    List<JournalAuditResponse> rechercher(String acteur, ActionAudit action, Long cibleId, Integer limite);

    Page<JournalAuditResponse> page(String acteur, ActionAudit action, Instant debut, Instant fin, int page, int taille);
}
