package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.Livraison;
import java.time.Instant;

/** US-406 : heure de livraison promise au client, figee a l'acceptation par le commerce, puis ETA actualisee. */
public interface EstimationLivraisonService {
    record Promesse(Instant heure, String source) { }

    Promesse promesse(Livraison c, Instant maintenant);

    Instant arrivee(Livraison c, Instant maintenant);
}
