package com.fleetpulse.livraison.Service.Interface;

/** Cle HMAC des QR de remise (US-305). APP_REMISE_SECRET si defini, sinon le secret JWT (APP_JWT_SECRET). */
public interface SecretRemise {
    String valeur();
}
