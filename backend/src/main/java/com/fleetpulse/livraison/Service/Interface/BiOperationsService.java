package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.BiDto.OperationsVue;
import com.fleetpulse.livraison.Service.PeriodeBi;

/** Tableau de bord BI des operations, par periode et par zone. */
public interface BiOperationsService {
    OperationsVue dashboard(PeriodeBi p, Long zoneId);
}
