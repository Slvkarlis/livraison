package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.SuiviDto.SuiviCommandeVue;
import com.fleetpulse.livraison.Model.Livraison;
import java.time.Instant;

/** US-302 / US-303 / US-406 : le client suit sa commande (statut, coursier sur la carte, ETA et promesse de livraison). */
public interface SuiviCommandeService {
    SuiviCommandeVue suivi(String email, Long id);

    Instant arriveeEstimee(Livraison c, Instant maintenant);
}
