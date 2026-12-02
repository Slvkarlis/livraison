package com.fleetpulse.livraison.Service;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Meteo : lecture de la reponse Open-Meteo, cache, et pluie = 0 dans tous les cas d'echec. */
class MeteoServiceTest {
    HttpServer serveur;
    final AtomicInteger appels = new AtomicInteger();

    String demarrer(int statut, String corps) throws Exception {
        serveur = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        serveur.createContext("/", e -> {
            appels.incrementAndGet();
            assertTrue(e.getRequestURI().getQuery().contains("daily=precipitation_sum"));
            byte[] b = corps.getBytes(StandardCharsets.UTF_8);
            e.sendResponseHeaders(statut, b.length);
            e.getResponseBody().write(b);
            e.close();
        });
        serveur.start();
        return "http://127.0.0.1:" + serveur.getAddress().getPort() + "/v1/forecast";
    }

    @AfterEach void arreter() { if (serveur != null) serveur.stop(0); }

    @Test void pluieLueEtGardeeEnCache() throws Exception {
        String url = demarrer(200, "{\"daily\":{\"time\":[\"2026-12-01\",\"2026-12-02\",\"2026-12-03\"],\"precipitation_sum\":[0.0,17.3,null]},\"autre\":1}");
        MeteoService m = new MeteoService(true, url, 36.8, 10.18, 2000);
        assertEquals(17.3, m.pluieMm(LocalDate.of(2026, 12, 2)));
        assertEquals(0.0, m.pluieMm(LocalDate.of(2026, 12, 3)), "valeur absente : 0");
        assertEquals(0.0, m.pluieMm(LocalDate.of(2025, 1, 1)), "hors fenetre : 0");
        assertEquals(1, appels.get(), "une seule requete, puis le cache");
    }

    @Test void erreurOuDesactivationDonnentZero() throws Exception {
        MeteoService enErreur = new MeteoService(true, demarrer(500, "{}"), 36.8, 10.18, 2000);
        assertEquals(0.0, enErreur.pluieMm(LocalDate.of(2026, 12, 2)));
        assertEquals(0.0, enErreur.pluieMm(LocalDate.of(2026, 12, 2)));
        assertEquals(1, appels.get(), "apres un echec, pas de nouvel appel avant 15 minutes");
        MeteoService injoignable = new MeteoService(true, "http://127.0.0.1:1/v1/forecast", 36.8, 10.18, 300);
        assertEquals(0.0, injoignable.pluieMm(LocalDate.of(2026, 12, 2)));
        MeteoService inactif = new MeteoService(false, "http://127.0.0.1:1", 36.8, 10.18, 300);
        assertFalse(inactif.actif());
        assertEquals(0.0, inactif.pluieMm(LocalDate.of(2026, 12, 2)));
    }
}
