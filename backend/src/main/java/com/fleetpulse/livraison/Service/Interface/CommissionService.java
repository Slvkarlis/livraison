package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.FinanceDto.CommissionsVue;
import com.fleetpulse.livraison.Dto.FinanceDto.TauxRequest;
import com.fleetpulse.livraison.Dto.FinanceDto.TauxVue;
import com.fleetpulse.livraison.Model.Partenaire;
import java.math.BigDecimal;

/** US-502 : taux de commission configurables. */
public interface CommissionService {
    BigDecimal tauxApplicable(Partenaire p);

    CommissionsVue lister();

    TauxVue definir(String email, TauxRequest r);

    void supprimer(Long id);
}
