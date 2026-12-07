package com.fleetpulse.livraison.Config;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fleetpulse.livraison.Security.LimiteurConnexion;
import com.fleetpulse.livraison.Security.RedisCompteursEchecs;
import java.time.*;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;

/** Redis facultatif : desactive, en panne puis retabli ; le repli prend toujours le relais (docs/REDIS.md). */
class RedisFleetPulseTest {
    static final class Horloge extends Clock {
        Instant t = Instant.parse("2026-12-02T10:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId z) { return this; }
        @Override public Instant instant() { return t; }
    }

    @Test void desactiveUtiliseToujoursLeRepli() {
        RedisFleetPulse r = injecter(new RedisFleetPulse(), "actif", false, "redis", mock(StringRedisTemplate.class), "horloge", Clock.systemUTC());
        assertFalse(r.disponible());
        assertEquals("repli", r.executer(t -> "redis", () -> "repli"));
        assertEquals("DESACTIVE", r.etat().statut());
    }

    @Test void pannePuisPauseDeTrenteSecondesPuisNouvelEssai() {
        Horloge h = new Horloge();
        StringRedisTemplate t = mock(StringRedisTemplate.class);
        RedisFleetPulse r = injecter(new RedisFleetPulse(), "actif", true, "redis", t, "horloge", h);
        int[] appels = {0};
        assertEquals("repli", r.executer(x -> { appels[0]++; throw new RedisConnectionFailureException("refus"); }, () -> "repli"));
        assertFalse(r.disponible(), "disjoncteur ouvert");
        assertEquals("repli", r.executer(x -> { appels[0]++; return "redis"; }, () -> "repli"));
        assertEquals(1, appels[0], "pas de nouvel appel pendant la pause");
        assertEquals("REPLI", r.etat().statut());
        h.t = h.t.plusSeconds(31);
        assertEquals("redis", r.executer(x -> { appels[0]++; return "redis"; }, () -> "repli"));
        assertEquals(2, appels[0]);
    }

    @Test void limiteurDeConnexionSansRedisResteEfficace() {
        RedisFleetPulse r = injecter(new RedisFleetPulse(), "actif", false, "redis", null, "horloge", Clock.systemUTC());
        var compteurs = injecter(new RedisCompteursEchecs(), "redis", r, "repli", new LimiteurConnexion.EnMemoire(), "horloge", Clock.systemUTC());
        Duration fenetre = Duration.ofMinutes(15);
        for (int i = 0; i < 3; i++) compteurs.ajouter("connexion:id:a@b.tn", fenetre);
        assertTrue(compteurs.attenteSecondes("connexion:id:a@b.tn", 3, fenetre) > 0);
        compteurs.effacer("connexion:id:a@b.tn");
        assertEquals(0, compteurs.attenteSecondes("connexion:id:a@b.tn", 3, fenetre));
    }

    @Test void limiteurBasculeEnMemoireSiRedisTombe() {
        StringRedisTemplate t = mock(StringRedisTemplate.class);
        when(t.opsForZSet()).thenThrow(new RedisConnectionFailureException("arrete"));
        RedisFleetPulse r = injecter(new RedisFleetPulse(), "actif", true, "redis", t, "horloge", Clock.systemUTC());
        var compteurs = injecter(new RedisCompteursEchecs(), "redis", r, "repli", new LimiteurConnexion.EnMemoire(), "horloge", Clock.systemUTC());
        Duration fenetre = Duration.ofMinutes(15);
        compteurs.ajouter("connexion:ip:1.2.3.4", fenetre);
        compteurs.ajouter("connexion:ip:1.2.3.4", fenetre);
        assertTrue(compteurs.attenteSecondes("connexion:ip:1.2.3.4", 2, fenetre) > 0, "les echecs sont comptes malgre la panne");
    }
}
