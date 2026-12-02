package com.fleetpulse.livraison.Service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Cle HMAC des QR de remise (US-305). APP_REMISE_SECRET si defini, sinon le secret JWT (APP_JWT_SECRET). */
@Component
public class SecretRemise {
    private final String valeur;

    public SecretRemise(@Value("${app.remise.secret:}") String remise, @Value("${app.jwt.secret:}") String jwt) {
        String valeur = remise == null || remise.isBlank() ? jwt : remise;
        if (valeur == null || valeur.length() < 32)
            throw new IllegalStateException("APP_REMISE_SECRET (ou APP_JWT_SECRET) : 32 caractères minimum (voir docs/SECURITE.md).");
        this.valeur = valeur;
    }

    String valeur() { return valeur; }
}
