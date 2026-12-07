package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.ReclamationDto.DecisionRequest;
import com.fleetpulse.livraison.Dto.ReclamationDto.OuvertureRequest;
import com.fleetpulse.livraison.Dto.ReclamationDto.ReclamationVue;
import java.util.List;

/** Reclamations (Sprint 7). US-516. */
public interface ReclamationService {
    ReclamationVue ouvrir(String email, OuvertureRequest r);

    List<ReclamationVue> mesReclamations(String email);

    List<ReclamationVue> aTraiter();

    ReclamationVue decider(String emailFinance, Long id, DecisionRequest r);
}
