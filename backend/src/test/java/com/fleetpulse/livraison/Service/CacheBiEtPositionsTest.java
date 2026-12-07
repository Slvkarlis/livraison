package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fleetpulse.livraison.Config.RedisFleetPulse;
import com.fleetpulse.livraison.Model.Livreur;
import com.fleetpulse.livraison.Repository.LivreurRepository;
import com.fleetpulse.livraison.Service.Interface.PositionsTempsReel;
import com.fleetpulse.livraison.Service.InterfaceImpl.CacheBiImpl;
import com.fleetpulse.livraison.Service.InterfaceImpl.PositionsTempsReelImpl;
import java.time.*;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/** Cache BI et index des positions, sans Redis : repli memoire et MySQL (docs/REDIS.md). */
class CacheBiEtPositionsTest {
    final RedisFleetPulse sansRedis = injecter(new RedisFleetPulse(), "actif", false, "redis", null, "horloge", Clock.systemUTC());

    record Valeur(int n) { }

    @Test void cacheMemoireAvecExpiration() {
        Instant[] t = {Instant.parse("2026-12-02T10:00:00Z")};
        Clock horloge = new Clock() {
            @Override public ZoneId getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(ZoneId z) { return this; }
            @Override public Instant instant() { return t[0]; }
        };
        CacheBiImpl cache = injecter(new CacheBiImpl(), "redis", sansRedis, "secondes", 60L, "horloge", horloge);
        AtomicInteger calculs = new AtomicInteger();
        assertEquals(1, cache.obtenir("k", Valeur.class, () -> new Valeur(calculs.incrementAndGet())).n());
        assertEquals(1, cache.obtenir("k", Valeur.class, () -> new Valeur(calculs.incrementAndGet())).n(), "servi par le cache");
        assertEquals(2, cache.obtenir("autre", Valeur.class, () -> new Valeur(calculs.incrementAndGet())).n(), "cle differente");
        t[0] = t[0].plusSeconds(61);
        assertEquals(3, cache.obtenir("k", Valeur.class, () -> new Valeur(calculs.incrementAndGet())).n(), "expire apres 60 s");
    }

    @Test void dureeNulleDesactiveLeCache() {
        CacheBiImpl cache = injecter(new CacheBiImpl(), "redis", sansRedis, "secondes", 0L, "horloge", Clock.systemUTC());
        AtomicInteger calculs = new AtomicInteger();
        cache.obtenir("k", Valeur.class, () -> new Valeur(calculs.incrementAndGet()));
        cache.obtenir("k", Valeur.class, () -> new Valeur(calculs.incrementAndGet()));
        assertEquals(2, calculs.get());
    }

    static Livreur coursier(long id, double lat, double lng, Instant quand, boolean disponible) {
        Livreur l = new Livreur(); l.setId(id); l.setPrenom("C" + id); l.setStatut(com.fleetpulse.livraison.Model.enums.StatutCompte.ACTIF);
        l.setDisponible(disponible); l.placer(lat, lng, quand); return l;
    }

    @Test void coursiersProchesCalculesSurMySqlSansRedis() {
        LivreurRepository livreurs = mock(LivreurRepository.class);
        Instant maintenant = Instant.now();
        when(livreurs.findAll()).thenReturn(List.of(
                coursier(1, 36.8065, 10.1815, maintenant, true),               // au point
                coursier(2, 36.8200, 10.1815, maintenant, true),               // ~1,5 km
                coursier(3, 36.8100, 10.1815, maintenant, false),              // indisponible
                coursier(4, 36.8070, 10.1815, maintenant.minusSeconds(3600), true),  // position perimee
                coursier(5, 36.9500, 10.1815, maintenant, true)));             // ~16 km
        PositionsTempsReelImpl p = injecter(new PositionsTempsReelImpl(), "redis", sansRedis, "livreurs", livreurs);
        var proches = p.autour(36.8065, 10.1815, 3, 10, true);
        assertEquals(List.of(1L, 2L), proches.stream().map(PositionsTempsReel.Proche::livreurId).toList());
        assertEquals("mysql", proches.getFirst().source());
        assertEquals(3, p.autour(36.8065, 10.1815, 3, 10, false).size(), "indisponibles inclus sur demande");
        assertEquals(1, p.autour(36.8065, 10.1815, 3, 1, true).size(), "limite");
        assertThrows(IllegalArgumentException.class, () -> p.autour(36.8, 10.18, 0, 10, true));
        p.publier(1L, 36.8, 10.18, maintenant);   // sans Redis : sans effet, sans erreur
    }
}
