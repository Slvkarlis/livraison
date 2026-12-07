package com.fleetpulse.livraison.Service.Interface;

/** Invitations dédupliquées par groupe et plafonnées en base sous verrou du destinataire. */
public interface InvitationsQuartierService {
    void inviter(QuartierService.GroupeChange e);
}
