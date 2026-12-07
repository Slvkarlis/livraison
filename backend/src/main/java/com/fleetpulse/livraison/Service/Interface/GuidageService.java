package com.fleetpulse.livraison.Service.Interface;

import java.util.List;

/** US-307 : le coursier est guide vers le commerce (AFFECTEE), puis vers le client (RECUPEREE, A_PROXIMITE). */
public interface GuidageService {
    record Guidage(String phase, Long commandeId, String cible, double cibleLatitude, double cibleLongitude,
                          double distanceKm, double dureeMinutes, String source, List<List<Double>> geometrie) { }

    Guidage guidage(String email, Long id);
}
