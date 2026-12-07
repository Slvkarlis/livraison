package com.fleetpulse.livraison.Service.Interface;

import java.time.Instant;
import java.util.List;

/** US-2B6 : horaires d'ouverture, pause manuelle et reprise du commerce connecte. */
public interface BoutiqueService {
    record Horaires(String ouverture, String fermeture, List<Integer> jours) { }

    record Etat(boolean ouvert, Horaires horaires, Instant pauseJusqua, boolean acceptePourCommandes,
                       int expirationsConsecutives) { }

    Etat etat(String email);

    Etat modifierHoraires(String email, Horaires h);

    Etat pause(String email, Integer minutes);

    Etat reprendre(String email);
}
