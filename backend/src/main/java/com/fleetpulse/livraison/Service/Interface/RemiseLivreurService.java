package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.EspaceLivreurDto.MissionVue;
import com.fleetpulse.livraison.Dto.EspaceLivreurDto.RemiseRequest;
import com.fleetpulse.livraison.Model.Livraison;
import java.math.BigDecimal;

/** US-306 : remise du colis au client. */
public interface RemiseLivreurService {
    MissionVue valider(String email, Long id, RemiseRequest r);

    void validerManuellement(Livraison c, com.fleetpulse.livraison.Model.Utilisateur responsable, BigDecimal montant,
            String motifEcart, String motif);
}
