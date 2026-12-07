package com.fleetpulse.livraison.Service.Interface;

import java.time.Instant;
import java.util.List;

/** US-519 : pilote sur 1 a 3 zones. */
public interface PiloteService {
    record ZonePilote(Long id, String nom, boolean pilote) { }

    record KpiPilote(String zone, int commandes, int livrees, int echecs, int expirees,
                            Double delaiMoyenMinutes, Double respectEtaPct) { }

    List<ZonePilote> zones();

    ZonePilote definir(Long zoneId, boolean pilote);

    List<KpiPilote> kpi(Instant depuis);
}
