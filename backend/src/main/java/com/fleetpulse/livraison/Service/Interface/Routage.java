package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Service.EstimationArrivee.Point;
import java.util.List;

/** Trajet routier pour le guidage (US-307). */
public interface Routage {
    /** Trace du trajet : distance, duree, source (osrm ou estimation) et geometrie [lat, lng] si connue. */
    record Trajet(double distanceKm, double dureeMinutes, String source, List<List<Double>> geometrie) { }

    Trajet trajet(Point de, Point vers, double vitesseKmh);
}
