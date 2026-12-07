package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.MarketplaceDto.AdresseRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.AdresseVue;
import java.util.List;

/** Adresses de livraison du client connecte. */
public interface AdresseService {
    List<AdresseVue> lister(String email);

    AdresseVue enregistrer(String email, Long id, AdresseRequest r);

    void supprimer(String email, Long id);
}
