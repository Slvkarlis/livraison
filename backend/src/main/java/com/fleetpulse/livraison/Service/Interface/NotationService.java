package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.NotationDto.Demande;
import com.fleetpulse.livraison.Dto.NotationDto.NotesVue;

/** Notes donnees apres une commande. */
public interface NotationService {
    NotesVue consulter(String email, Long id);

    NotesVue noter(String email, Long id, Demande demande);
}
