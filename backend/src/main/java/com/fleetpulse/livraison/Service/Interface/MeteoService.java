package com.fleetpulse.livraison.Service.Interface;

import java.time.LocalDate;
import java.util.Map;

/** Pluie du jour (mm) a Tunis, pour l'IA : la pluie augmente les commandes et ralentit les trajets. */
public interface MeteoService {
    boolean actif();

    double pluieMm(LocalDate jour);

    Map<LocalDate, Double> pluieEntre(LocalDate debut, LocalDate fin);
}
