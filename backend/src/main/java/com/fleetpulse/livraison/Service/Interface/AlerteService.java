package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.AlerteDto.AlerteVue;
import com.fleetpulse.livraison.Dto.AlerteDto.DemandeSeuil;
import com.fleetpulse.livraison.Dto.AlerteDto.SeuilVue;
import com.fleetpulse.livraison.Model.enums.TypeAlerte;
import java.util.List;

/** Seuils d'alerte du responsable et alertes en cours. */
public interface AlerteService {
    List<SeuilVue> seuils(boolean finance);

    SeuilVue modifier(boolean finance, TypeAlerte type, DemandeSeuil r);

    List<AlerteVue> actualiser(boolean finance);
}
