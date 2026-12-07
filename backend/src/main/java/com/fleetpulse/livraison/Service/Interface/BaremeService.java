package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.FinanceDto.BaremeRequest;
import com.fleetpulse.livraison.Dto.FinanceDto.BaremeVue;
import java.math.BigDecimal;
import java.util.List;

/** US-512 : bareme de remuneration des coursiers par zone (base par mission + prix par km), defaut 3 DT + 0,5 DT/km. */
public interface BaremeService {
    record Bareme(BigDecimal base, BigDecimal parKm, boolean parDefaut) { }

    Bareme bareme(Long zoneId);

    BigDecimal remuneration(Long zoneId, double distanceKm);

    List<BaremeVue> lister();

    BaremeVue definir(String email, Long zoneId, BaremeRequest r);
}
