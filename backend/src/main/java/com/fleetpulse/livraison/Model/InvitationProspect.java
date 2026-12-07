package com.fleetpulse.livraison.Model;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Email d'invitation envoye a un commerce depuis la prospection : texte final, tel que le responsable l'a valide. */
@Entity @Getter @NoArgsConstructor
@Table(name = "invitation_prospect", indexes = @Index(name = "idx_invitation_prospect", columnList = "prospectId"))
public class InvitationProspect {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private Long prospectId;
    @Column(length = 160) private String destinataire;             // adresse du commerce, facultative en demonstration
    @Column(nullable = false, length = 150) private String sujet;
    @Column(nullable = false, length = 4000) private String message;
    @Column(nullable = false, length = 10) private String mode;    // SIMULE, DEMO ou REEL
    @Column(nullable = false, length = 160) private String envoyePar;
    @Column(nullable = false) private Instant envoyeLe = Instant.now();

    public InvitationProspect(Long prospectId, String destinataire, String sujet, String message, String mode, String envoyePar) {
        this.prospectId = prospectId;
        this.destinataire = destinataire;
        this.sujet = sujet;
        this.message = message;
        this.mode = mode;
        this.envoyePar = envoyePar;
    }
}
