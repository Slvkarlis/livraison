package com.fleetpulse.livraison.Service.Interface;

/** Envoi des invitations par la boite mail du responsable (SMTP, Gmail par defaut). */
public interface MessagerieInvitation {
    /** SIMULE : journal du serveur. DEMO : envoye a l'adresse du responsable. REEL : envoye au commerce. */
    enum Mode { SIMULE, DEMO, REEL }

    Mode mode();

    String adresseDemoMasquee();

    Mode envoyer(String commerce, String destinataire, String sujet, String message);
}
