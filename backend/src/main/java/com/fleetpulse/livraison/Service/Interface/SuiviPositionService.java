package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.EspaceLivreurDto.PositionRequest;
import com.fleetpulse.livraison.Dto.EspaceLivreurDto.PositionVue;
import com.fleetpulse.livraison.Dto.SuiviDto.PositionCommande;

/** US-301 : positions GPS envoyees par l'application coursier pendant ses missions. */
public interface SuiviPositionService {
    /** Publie apres validation de la transaction par DiffusionTempsReel. */
    record PositionDiffusee(String clientEmail, PositionCommande position) { }

    PositionVue enregistrer(String email, PositionRequest r);
}
