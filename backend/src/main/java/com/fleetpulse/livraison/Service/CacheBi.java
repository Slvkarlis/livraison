package com.fleetpulse.livraison.Service;

import com.fleetpulse.livraison.Config.RedisFleetPulse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Cache court des resultats BI (docs/REDIS.md) : un tableau de bord ouvert par plusieurs responsables, ou rafraichi,
 * ne relance pas les agregations sur 16 semaines de commandes. Duree de vie : app.cache.bi.ttl-secondes (60 s) ;
 * les chiffres peuvent donc avoir jusqu'a une minute de retard, ce qui est sans effet sur des tendances journalieres.
 *
 * <p>Stockage : Redis (JSON, expiration geree par Redis, partage entre instances) ; sinon la memoire du processus.
 * 0 seconde (tests) : pas de cache du tout.
 */
@Component
public class CacheBi {
    private static final Logger log = LoggerFactory.getLogger(CacheBi.class);
    static final int ENTREES_MAX = 200;

    private final RedisFleetPulse redis;
    private final Duration duree;
    private final Clock horloge;
    private final JsonMapper json = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();
    private final Map<String, Entree> memoire = new ConcurrentHashMap<>();

    record Entree(Object valeur, Instant expire) { }

    @Autowired
    public CacheBi(RedisFleetPulse redis, @Value("${app.cache.bi.ttl-secondes:60}") long secondes) {
        this(redis, Duration.ofSeconds(Math.max(0, secondes)), Clock.systemUTC());
    }

    CacheBi(RedisFleetPulse redis, Duration duree, Clock horloge) {
        this.redis = redis;
        this.duree = duree;
        this.horloge = horloge;
    }

    public <T> T obtenir(String cle, Class<T> type, Supplier<T> calcul) {
        if (duree.isZero()) return calcul.get();
        String k = RedisFleetPulse.PREFIXE + "bi:" + cle;
        String enCache = redis.executer(r -> r.opsForValue().get(k), () -> null);
        if (enCache != null) {
            try {
                return json.readValue(enCache, type);
            } catch (RuntimeException e) {
                log.warn("Entrée de cache BI illisible ({}) : recalcul", e.getMessage());
            }
        } else if (!redis.disponible()) {
            Entree e = memoire.get(k);
            if (e != null && horloge.instant().isBefore(e.expire())) return type.cast(e.valeur());
        }
        T valeur = calcul.get();
        boolean dansRedis = redis.executer(r -> { r.opsForValue().set(k, json.writeValueAsString(valeur), duree); return true; }, () -> false);
        if (!dansRedis) {
            if (memoire.size() >= ENTREES_MAX) memoire.entrySet().removeIf(e -> !horloge.instant().isBefore(e.getValue().expire()));
            if (memoire.size() < ENTREES_MAX) memoire.put(k, new Entree(valeur, horloge.instant().plus(duree)));
        }
        return valeur;
    }
}
