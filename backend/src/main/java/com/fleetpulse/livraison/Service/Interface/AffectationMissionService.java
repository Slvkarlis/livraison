package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Model.Livreur;
import java.util.Collection;

/** US-2B8 : affectation simple d'une commande prete a un coursier disponible, dans la zone du commerce. */
public interface AffectationMissionService {
    void affecterSiPossible(Livraison commande);

    void affecterCommandesEnAttente(Livreur livreur, Collection<Long> zoneIds);
}
