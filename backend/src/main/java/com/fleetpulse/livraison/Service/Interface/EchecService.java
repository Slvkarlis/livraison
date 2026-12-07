package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.EchecDto.DecisionRequest;
import com.fleetpulse.livraison.Dto.EchecDto.EchecRequest;
import com.fleetpulse.livraison.Dto.EchecDto.EchecVue;
import java.util.List;

/** Echecs de livraison (Sprint 7). */
public interface EchecService {
    com.fleetpulse.livraison.Dto.EspaceLivreurDto.MissionVue declarer(String email, Long id, EchecRequest r);

    EchecVue decider(String email, Long id, DecisionRequest r);

    List<EchecVue> echecs();
}
