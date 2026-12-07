package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.BiDto.CoursiersVue;
import com.fleetpulse.livraison.Service.PeriodeBi;

/** Tableau de bord BI des coursiers, par periode et par zone. */
public interface BiCoursierService {
    CoursiersVue dashboard(PeriodeBi p, Long zoneId);
}
