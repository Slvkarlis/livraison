package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.BiDto.PartenairesVue;
import com.fleetpulse.livraison.Service.PeriodeBi;

/** Tableau de bord BI des partenaires, par periode et par zone. */
public interface BiPartenaireService {
    PartenairesVue dashboard(PeriodeBi p, Long zoneId);
}
