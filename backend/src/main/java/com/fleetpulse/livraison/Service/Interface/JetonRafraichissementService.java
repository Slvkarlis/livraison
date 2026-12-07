package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.Utilisateur;

/** Jetons de rafraichissement (US-102) : seul leur hash SHA-256 est stocke. */
public interface JetonRafraichissementService {
    long dureeMs();

    String emettre(Utilisateur utilisateur);

    Utilisateur consommer(String jeton);

    void revoquer(String jeton);

    void revoquerTous(Utilisateur utilisateur);
}
