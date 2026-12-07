package com.fleetpulse.livraison.Service.Interface;

import java.util.function.Supplier;

/** Cache court des resultats BI (docs/REDIS.md). */
public interface CacheBi {
    <T> T obtenir(String cle, Class<T> type, Supplier<T> calcul);
}
