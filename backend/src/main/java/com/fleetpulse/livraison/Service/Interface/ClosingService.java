package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.FinanceDto.ClosingRequest;
import com.fleetpulse.livraison.Dto.FinanceDto.ClosingVue;
import com.fleetpulse.livraison.Service.PeriodeBi;
import java.time.LocalDate;
import java.util.List;

/** US-506 / US-512 : closing hebdomadaire. */
public interface ClosingService {
    com.fleetpulse.livraison.Dto.BiDto.Attentes attentesBi(PeriodeBi periode);

    ClosingVue apercu(LocalDate jour);

    ClosingVue valider(String email, ClosingRequest r);

    List<ClosingVue> lister();

    ClosingVue detail(Long id);
}
