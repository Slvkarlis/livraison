package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.enums.TypeCode;

/** Codes a 6 chiffres a usage unique, de duree limitee, avec un nombre d'essais limite (US-101, US-107). */
public interface CodeVerificationService {
    /** Code redemande trop tot (429). */
    class TropDeDemandesException extends RuntimeException {
        public TropDeDemandesException(String message) {
            super(message);
        }
    }

    String generer(String cible, TypeCode type);

    boolean verifier(String cible, TypeCode type, String code);
}
