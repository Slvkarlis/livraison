package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.Livraison;
import java.time.Instant;

/** US-310 : code de remise a 6 chiffres, envoye au client par SMS (email s'il n'a pas de telephone). */
public interface CodeRemiseService {
    enum Resultat { VALIDE, INCORRECT, BLOQUE }

    void creerEtEnvoyer(Livraison commande);

    Instant renvoyer(Livraison commande);

    Resultat verifier(Long commandeId, String saisie);
}
