package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.BiDto.VentesVue;
import com.fleetpulse.livraison.Service.PeriodeBi;
import java.math.BigDecimal;
import java.util.List;

/** Ventes du commerce connecte, en total et par jour. */
public interface VentesPartenaireService {
    /** Ventes d'un jour (heure de Tunis) : chiffre d'affaires des articles livres et nombre de commandes. */
    record JourVentes(String jour, BigDecimal chiffreAffaires, long commandes) { }

    VentesVue dashboard(String email, PeriodeBi periode);

    List<JourVentes> serie(String email, PeriodeBi periode);
}
