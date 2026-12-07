package com.fleetpulse.livraison.Service.Interface;

import java.time.Instant;
import java.util.List;

/** Dernieres positions des coursiers dans un index geographique Redis (GEOADD / GEOSEARCH, docs/REDIS.md). */
public interface PositionsTempsReel {
    record Proche(Long livreurId, String prenom, double km, Instant positionLe, boolean disponible, String source) { }

    void publier(Long livreurId, double latitude, double longitude, Instant date);

    List<Proche> autour(double latitude, double longitude, double rayonKm, int limite, boolean disponiblesSeulement);
}
