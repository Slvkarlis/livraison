package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.enums.TypeAlerte;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

/** Détection sur les agrégats réels, sans inventer d'historique de présence. */
public interface DetectionAlertes {
    Map<Long, BigDecimal> detecter(TypeAlerte type, BigDecimal seuil, Instant maintenant);
}
