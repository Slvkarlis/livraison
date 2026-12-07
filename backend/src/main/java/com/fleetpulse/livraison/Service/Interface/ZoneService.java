package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.MarketplaceDto.ZoneRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.ZoneVue;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Model.Zone;
import java.util.List;
import java.util.Optional;

/** Zones de livraison : recherche par position et gestion par le responsable. */
public interface ZoneService {
    Optional<Zone> trouver(double lat, double lng);

    Zone desservie(double lat, double lng);

    List<ZoneVue> lister();

    ZoneVue enregistrer(Long id, ZoneRequest r);

    void rattacher(Partenaire p);

    void supprimer(Long id);
}
