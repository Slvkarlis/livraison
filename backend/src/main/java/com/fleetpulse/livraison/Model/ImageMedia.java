package com.fleetpulse.livraison.Model;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;

/** Image televersée par un partenaire (logo, couverture ou photo de produit), servie publiquement sous /media/{id}. */
@Entity @Getter @Setter @NoArgsConstructor
public class ImageMedia {
    @Id @Column(length = 40) private String id;
    @Column(nullable = false) private Long partenaireId;
    @Column(nullable = false, length = 40) private String contentType;
    @Lob @Basic(fetch = FetchType.LAZY) @Column(nullable = false, columnDefinition = "MEDIUMBLOB") private byte[] contenu;
    @Column(nullable = false) private Instant creeLe = Instant.now();
}
