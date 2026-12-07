package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.LivraisonResponse;
import com.fleetpulse.livraison.Model.Livraison;
import java.math.BigDecimal;

/** Paiement par carte des livraisons de quartier. */
public interface PaiementQuartierService {
    boolean actif();

    void ouvrir(Livraison c, BigDecimal plafond);

    LivraisonResponse confirmer(String email, Long id);

    void synchroniser();
}
