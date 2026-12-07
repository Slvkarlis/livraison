package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.FinanceDto.CaisseCoursierVue;
import com.fleetpulse.livraison.Dto.FinanceDto.CaisseLivreurVue;
import com.fleetpulse.livraison.Dto.FinanceDto.CaissesVue;
import com.fleetpulse.livraison.Dto.FinanceDto.DepotRequest;
import com.fleetpulse.livraison.Dto.FinanceDto.RecuVue;
import com.fleetpulse.livraison.Service.PeriodeBi;
import java.math.BigDecimal;
import java.util.List;

/** US-504 / US-505 : cash detenu par les coursiers et depot integral au responsable FINANCE. */
public interface CaisseService {
    BigDecimal soldeBi(PeriodeBi periode);

    CaissesVue caisses();

    CaisseCoursierVue caisse(Long livreurId);

    CaisseLivreurVue caisseDuLivreur(String email);

    RecuVue deposer(String email, DepotRequest r);

    List<RecuVue> recus(Long livreurId, boolean avecCommandes);

    RecuVue recu(Long id);
}
