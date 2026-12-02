package com.fleetpulse.livraison.Security;

import com.fleetpulse.livraison.Config.RedisFleetPulse;
import java.time.Clock;
import java.time.Duration;
import java.util.UUID;
import org.springframework.data.redis.core.ZSetOperations;

/**
 * Echecs de connexion dans Redis (docs/REDIS.md) : un ensemble trie par cle (score = instant de l'echec en ms),
 * purge de la fenetre glissante a chaque lecture, expiration automatique de la cle apres la fenetre.
 * Partage entre plusieurs instances du backend et conserve si le backend redemarre (un attaquant ne remet pas
 * ses compteurs a zero en provoquant un redemarrage). Redis indisponible : compteurs en memoire du processus.
 */
public class RedisCompteursEchecs implements LimiteurConnexion.CompteursEchecs {
    private final RedisFleetPulse redis;
    private final LimiteurConnexion.CompteursEchecs repli;
    private final Clock horloge;

    public RedisCompteursEchecs(RedisFleetPulse redis, LimiteurConnexion.CompteursEchecs repli, Clock horloge) {
        this.redis = redis;
        this.repli = repli;
        this.horloge = horloge;
    }

    static String cle(String cle) { return RedisFleetPulse.PREFIXE + cle; }

    @Override
    public void ajouter(String cle, Duration fenetre) {
        long maintenant = horloge.millis();
        redis.ecrire(r -> {
            String k = cle(cle);
            r.opsForZSet().removeRangeByScore(k, 0, maintenant - fenetre.toMillis());
            r.opsForZSet().add(k, maintenant + ":" + UUID.randomUUID(), maintenant);
            r.expire(k, fenetre);
        }, () -> repli.ajouter(cle, fenetre));
    }

    @Override
    public long attenteSecondes(String cle, int limite, Duration fenetre) {
        long maintenant = horloge.millis();
        return redis.executer(r -> {
            String k = cle(cle);
            r.opsForZSet().removeRangeByScore(k, 0, maintenant - fenetre.toMillis());
            Long n = r.opsForZSet().zCard(k);
            if (n == null || n < limite) return 0L;
            var plusAncien = r.opsForZSet().rangeWithScores(k, 0, 0);
            if (plusAncien == null || plusAncien.isEmpty()) return 0L;
            ZSetOperations.TypedTuple<String> t = plusAncien.iterator().next();
            double score = t.getScore() == null ? maintenant : t.getScore();
            return Math.max(1L, ((long) score + fenetre.toMillis() - maintenant + 999) / 1000);
        }, () -> repli.attenteSecondes(cle, limite, fenetre));
    }

    @Override
    public void effacer(String cle) {
        repli.effacer(cle);
        redis.ecrire(r -> r.delete(cle(cle)), () -> { });
    }
}
