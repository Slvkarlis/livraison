package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.AffectationZoneDto.AffectationRequest;
import com.fleetpulse.livraison.Dto.AffectationZoneDto.AffectationVue;
import java.util.List;

/** US-2B11 : le Responsable rattache chaque coursier a ses zones. */
public interface AffectationZoneService {
    List<AffectationVue> lister(Long livreurId);

    AffectationVue affecter(Long livreurId, AffectationRequest r);

    void retirer(Long livreurId, Long affectationId);
}
