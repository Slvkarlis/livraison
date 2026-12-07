package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.MarketplaceDto.MediaRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.MediaVue;
import com.fleetpulse.livraison.Model.ImageMedia;

/** Images envoyees par les utilisateurs : enregistrement et lecture. */
public interface MediaService {
    MediaVue enregistrer(String email, MediaRequest requete);

    ImageMedia lire(String id);
}
