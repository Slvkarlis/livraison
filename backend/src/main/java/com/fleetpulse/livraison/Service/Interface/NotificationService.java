package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.NotificationDto.AppareilRequest;
import com.fleetpulse.livraison.Dto.NotificationDto.BoiteNotifications;
import com.fleetpulse.livraison.Dto.NotificationDto.NotificationVue;
import com.fleetpulse.livraison.Model.Utilisateur;
import java.util.List;

/** US-304 : le client est notifie a chaque changement de statut de sa commande. */
public interface NotificationService {
    record InvitationEnvoyee(String email, Long groupeId, NotificationVue notification, List<String> jetons) { }

    void inviterQuartier(Utilisateur client, Long groupeId, String texte);

    BoiteNotifications boite(String email);

    void marquerLues(String email);

    void enregistrerAppareil(String email, AppareilRequest r);

    void retirerAppareil(String email, AppareilRequest r);
}
