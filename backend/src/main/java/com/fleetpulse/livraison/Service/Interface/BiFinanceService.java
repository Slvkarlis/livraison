package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.BiDto.FinanceVue;
import com.fleetpulse.livraison.Service.PeriodeBi;

/** Tableau de bord BI Finance, par periode. */
public interface BiFinanceService {
    FinanceVue dashboard(PeriodeBi periode);
}
