package com.fleetpulse.livraison.Service.Interface;

import java.time.Instant;

/** US-2B6 : une commande restee sans reponse du partenaire expire apres le delai (2 min par defaut, critere global 1). */
public interface ExpirationCommandeService {
    void verifier();

    int expirerAvant(Instant maintenant);
}
