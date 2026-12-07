package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Service.Interface.SecretRemise;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Cle HMAC des QR de remise (US-305). APP_REMISE_SECRET si defini, sinon le secret JWT (APP_JWT_SECRET). */
@Component
public class SecretRemiseImpl implements SecretRemise {
    @Value("${app.remise.secret:}") private String remise;
    @Value("${app.jwt.secret:}") private String jwt;
    private String valeur;

    @PostConstruct
    void initialiser() {
        valeur = remise == null || remise.isBlank() ? jwt : remise;
        if (valeur == null || valeur.length() < 32)
            throw new IllegalStateException("APP_REMISE_SECRET (ou APP_JWT_SECRET) : 32 caractères minimum (voir docs/SECURITE.md).");
    }

    @Override
    public String valeur() { return valeur; }
}
