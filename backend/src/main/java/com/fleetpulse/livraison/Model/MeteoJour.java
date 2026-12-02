package com.fleetpulse.livraison.Model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import lombok.*;

/**
 * Pluie relevee pour un jour passe (Tunis). Journal permanent : Open-Meteo ne rend que les 92 derniers jours, or
 * l'entrainement de l'IA et les graphiques BI ont besoin de tout l'historique. source = OPEN_METEO ou SIMULATION
 * (donnees de demonstration chargees par outils/donnees, jamais ecrasees par un releve reel).
 */
@Entity @Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class MeteoJour {
    @Id private LocalDate jour;
    @Column(nullable = false) private double pluieMm;
    @Column(nullable = false, length = 20) private String source;
    @Column(nullable = false) private Instant releveLe;
}
