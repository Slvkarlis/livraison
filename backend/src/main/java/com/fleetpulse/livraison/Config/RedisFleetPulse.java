package com.fleetpulse.livraison.Config;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.function.Function;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Point d'acces unique a Redis (docs/REDIS.md). Redis est <b>facultatif</b> : chaque usage fournit un repli
 * (memoire du processus ou MySQL). Si une commande echoue (Redis arrete, reseau), Redis est mis de cote 30 secondes
 * - disjoncteur - pour ne pas ralentir chaque requete, puis retente automatiquement.
 */
@Component
public class RedisFleetPulse {
    private static final Logger log = LoggerFactory.getLogger(RedisFleetPulse.class);
    /** Prefixe de toutes les cles FleetPulse (base Redis partageable). */
    public static final String PREFIXE = "fp:";
    static final Duration PAUSE_APRES_ECHEC = Duration.ofSeconds(30);

    private final boolean actif;
    private final StringRedisTemplate redis;
    private final Clock horloge;
    private volatile Instant pauseJusqua = Instant.EPOCH;
    private volatile String derniereErreur;

    @Autowired
    public RedisFleetPulse(@Value("${app.redis.actif:false}") boolean actif, ObjectProvider<StringRedisTemplate> templates) {
        this(actif, actif ? templates.getIfAvailable() : null, Clock.systemUTC());
    }

    public RedisFleetPulse(boolean actif, StringRedisTemplate redis, Clock horloge) {
        this.actif = actif && redis != null;
        this.redis = redis;
        this.horloge = horloge;
    }

    /** Configure et pas en pause apres un echec recent. */
    public boolean disponible() {
        return actif && !horloge.instant().isBefore(pauseJusqua);
    }

    /** Execute la commande Redis, ou le repli si Redis est desactive, en pause ou en erreur. */
    public <T> T executer(Function<StringRedisTemplate, T> commande, Supplier<T> repli) {
        if (!disponible()) return repli.get();
        try {
            T resultat = commande.apply(redis);
            derniereErreur = null;
            return resultat;
        } catch (RuntimeException e) {
            pauseJusqua = horloge.instant().plus(PAUSE_APRES_ECHEC);
            if (derniereErreur == null) log.warn("Redis indisponible ({}) : repli memoire/MySQL pendant {} s", e.getMessage(), PAUSE_APRES_ECHEC.toSeconds());
            derniereErreur = e.getClass().getSimpleName() + (e.getMessage() == null ? "" : " : " + e.getMessage());
            return repli.get();
        }
    }

    /** Ecriture sans resultat ; ignoree (avec repli eventuel) si Redis ne repond pas. */
    public void ecrire(java.util.function.Consumer<StringRedisTemplate> commande, Runnable repli) {
        executer(r -> { commande.accept(r); return Boolean.TRUE; }, () -> { repli.run(); return Boolean.FALSE; });
    }

    /** Etat pour l'ecran d'administration et la recette : desactive, actif, ou en repli (avec la cause). */
    public Etat etat() {
        if (!actif) return new Etat("DESACTIVE", "Redis non configuré (APP_REDIS_ACTIF=false) : mémoire et MySQL.");
        if (!disponible()) return new Etat("REPLI", "Redis ne répond pas : " + derniereErreur + ". Nouvel essai dans 30 s au plus.");
        String pong = executer(r -> r.execute((org.springframework.data.redis.core.RedisCallback<String>) c -> c.ping()), () -> null);
        return pong == null ? new Etat("REPLI", "Redis ne répond pas : " + derniereErreur) : new Etat("ACTIF", "Redis répond (" + pong + ").");
    }

    public record Etat(String statut, String detail) { }
}
