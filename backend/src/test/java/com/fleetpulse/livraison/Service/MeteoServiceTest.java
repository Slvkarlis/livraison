package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;

import com.fleetpulse.livraison.Service.InterfaceImpl.MeteoServiceImpl;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import com.fleetpulse.livraison.Model.MeteoJour;
import com.fleetpulse.livraison.Repository.MeteoJourRepository;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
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
        MeteoServiceImpl m = injecter(new MeteoServiceImpl(), "actif", true, "url", url, "latitude", 36.8, "longitude", 10.18, "delaiMs", 2000);
        assertEquals(17.3, m.pluieMm(LocalDate.of(2026, 12, 2)));
        assertEquals(0.0, m.pluieMm(LocalDate.of(2026, 12, 3)), "valeur absente : 0");
        assertEquals(0.0, m.pluieMm(LocalDate.of(2025, 1, 1)), "hors fenetre : 0");
        assertEquals(1, appels.get(), "une seule requete, puis le cache");
    }

    @Test void erreurOuDesactivationDonnentZero() throws Exception {
        MeteoServiceImpl enErreur = injecter(new MeteoServiceImpl(), "actif", true, "url", demarrer(500, "{}"), "latitude", 36.8, "longitude", 10.18, "delaiMs", 2000);
        assertEquals(0.0, enErreur.pluieMm(LocalDate.of(2026, 12, 2)));
        assertEquals(0.0, enErreur.pluieMm(LocalDate.of(2026, 12, 2)));
        assertEquals(1, appels.get(), "apres un echec, pas de nouvel appel avant 15 minutes");
        MeteoServiceImpl injoignable = injecter(new MeteoServiceImpl(), "actif", true, "url", "http://127.0.0.1:1/v1/forecast", "latitude", 36.8, "longitude", 10.18, "delaiMs", 300);
        assertEquals(0.0, injoignable.pluieMm(LocalDate.of(2026, 12, 2)));
        MeteoServiceImpl inactif = injecter(new MeteoServiceImpl(), "actif", false, "url", "http://127.0.0.1:1", "latitude", 36.8, "longitude", 10.18, "delaiMs", 300);
        assertFalse(inactif.actif());
        assertEquals(0.0, inactif.pluieMm(LocalDate.of(2026, 12, 2)));
    }

    @Test void journalLuAvantOpenMeteoEtPrioritaire() throws Exception {
        String url = demarrer(200, "{\"daily\":{\"time\":[\"2026-12-02\"],\"precipitation_sum\":[3.0]}}");
        MeteoJourRepository journal = mock(MeteoJourRepository.class);
        LocalDate jour = LocalDate.of(2026, 11, 20);
        when(journal.findById(jour)).thenReturn(Optional.of(new MeteoJour(jour, 21.5, "SIMULATION", java.time.Instant.now())));
        when(journal.findById(LocalDate.of(2026, 12, 2))).thenReturn(Optional.empty());
        MeteoServiceImpl m = injecter(new MeteoServiceImpl(), "actif", true, "url", url, "latitude", 36.8, "longitude", 10.18, "delaiMs", 2000);
        m.setJournal(journal);
        assertEquals(21.5, m.pluieMm(jour), "jour journalise : pas d'appel reseau");
        assertEquals(0, appels.get());
        assertEquals(21.5, m.pluieMm(jour));
        verify(journal, times(1)).findById(jour);   // garde en memoire ensuite
        assertEquals(3.0, m.pluieMm(LocalDate.of(2026, 12, 2)), "absent du journal : Open-Meteo");
        MeteoServiceImpl horsLigne = injecter(new MeteoServiceImpl(), "actif", false, "url", "", "latitude", 36.8, "longitude", 10.18, "delaiMs", 300);
        horsLigne.setJournal(journal);
        assertEquals(21.5, horsLigne.pluieMm(jour), "meteo desactivee : le journal (simulation) reste lu");
        when(journal.findAllByJourBetween(any(), any())).thenReturn(List.of());
        assertEquals(3, horsLigne.pluieEntre(jour, jour.plusDays(2)).size());
    }
}
