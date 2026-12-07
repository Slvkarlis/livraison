package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;
import com.fleetpulse.livraison.Service.Interface.ServiceIa;
import com.fleetpulse.livraison.Service.InterfaceImpl.ServiceIaImpl;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Client du service d'IA : contrat JSON et mode degrade (aucune exception, reponse vide). */
class ServiceIaTest {
    HttpServer serveur;
    final AtomicReference<String> recu = new AtomicReference<>();
    final AtomicReference<String> montee = new AtomicReference<>();

    String demarrer(int statut, String reponse) throws Exception { return demarrer(statut, reponse, 0); }

    String demarrer(int statut, String reponse, long attenteMs) throws Exception {
        serveur = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        serveur.createContext("/", echange -> {
            try { Thread.sleep(attenteMs); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            montee.set(echange.getRequestHeaders().getFirst("Upgrade"));
            recu.set(echange.getRequestURI().getPath() + " " + new String(echange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] corps = reponse.getBytes(StandardCharsets.UTF_8);
            echange.sendResponseHeaders(statut, corps.length);
            echange.getResponseBody().write(corps);
            echange.close();
        });
        serveur.start();
        return "http://127.0.0.1:" + serveur.getAddress().getPort() + "/";
    }

    @AfterEach void arreter() { if (serveur != null) serveur.stop(0); }

    final ServiceIa.CaracteristiquesEta eta = new ServiceIa.CaracteristiquesEta(3L, 10, 1.8, 20, 12, 2, 1);

    @Test void sansUrlLesReglesS_appliquent() {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", "", "delaiMs", 800);
        assertFalse(ia.actif());
        assertTrue(ia.predireEta(eta).isEmpty());
    }

    @Test void predictionLueEtChampsInconnusIgnores() throws Exception {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"preparationMin\":12.5,\"trajetMin\":6,\"modele\":\"gbr\",\"version\":3}"), "delaiMs", 2000);
        var p = ia.predireEta(eta).orElseThrow();
        assertEquals(12.5, p.preparationMin());
        assertEquals("gbr", p.modele());
        assertTrue(recu.get().startsWith("/v1/eta "));
        assertTrue(recu.get().contains("\"preparationAnnonceeMin\":10"));
        assertNull(montee.get(), "pas de montee HTTP/2 (h2c) : uvicorn la refuse et perd le corps du POST");
    }

    @Test void reponseIncoherenteOuErreurDonnentLeModeDegrade() throws Exception {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"preparationMin\":-4,\"trajetMin\":6}"), "delaiMs", 2000);
        assertTrue(ia.predireEta(eta).isEmpty(), "duree negative ecartee");
        arreter();
        ia = injecter(new ServiceIaImpl(), "url", demarrer(500, "{}"), "delaiMs", 2000);
        assertTrue(ia.predireEta(eta).isEmpty());
        arreter();
        ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "pas du json"), "delaiMs", 2000);
        assertTrue(ia.proposerLots(new ServiceIa.DemandeLots(List.of(), Map.of(), 1.5, 20, 35)).isEmpty());
    }

    @Test void serviceInjoignable() {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", "http://127.0.0.1:1", "delaiMs", 200);
        assertTrue(ia.actif());
        assertTrue(ia.predireEta(eta).isEmpty());
    }

    @Test void margeDePromesseEtPluieTransmises() throws Exception {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"preparationMin\":12,\"trajetMin\":8,\"margeMin\":4.4,\"modele\":\"gbr\"}"), "delaiMs", 2000);
        var p = ia.predireEta(new ServiceIa.CaracteristiquesEta(3L, 10, 1.8, 20, 12, 2, 1, 17.5)).orElseThrow();
        assertEquals(4.4, p.margeMin());
        assertTrue(recu.get().contains("\"pluieMm\":17.5"));
        arreter();
        ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"preparationMin\":12,\"trajetMin\":8,\"margeMin\":-3,\"modele\":\"gbr\"}"), "delaiMs", 2000);
        assertNull(ia.predireEta(eta).orElseThrow().margeMin(), "marge incoherente ignoree : la regle du backend s'applique");
    }

    @Test void previsionDeDemandeAvecHistoriqueEtFourchette() throws Exception {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"previsions\":[{\"zoneId\":1,\"date\":\"2026-12-05\",\"heure\":20,"
                + "\"commandesPrevues\":4.2,\"bas\":2,\"haut\":7,\"regle\":\"gbr\"}],\"modele\":\"gbr\"}"), "delaiMs", 2000);
        var requete = new ServiceIa.RequeteDemande(List.of(new ServiceIa.CreneauIa(1L, "2026-12-05", 20, false, 12.0)),
                List.of(new ServiceIa.HistoriqueIa(1L, "2026-11-28", 20, 5)));
        var r = ia.predireDemande(requete).orElseThrow();
        assertEquals(7.0, r.previsions().getFirst().haut());
        assertTrue(recu.get().startsWith("/v1/demande/predire "));
        assertTrue(recu.get().contains("\"historique\":[{\"zoneId\":1,\"date\":\"2026-11-28\",\"heure\":20,\"commandes\":5}]"));
        assertTrue(ia.predireDemande(new ServiceIa.RequeteDemande(List.of(), List.of())).isEmpty(), "rien a prevoir : aucun appel");
        arreter();
        ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"previsions\":[],\"modele\":\"gbr\"}"), "delaiMs", 2000);
        assertTrue(ia.predireDemande(requete).isEmpty(), "nombre de previsions different : repli");
    }

    @Test void scoresDeProspectsAvecLeDelaiDesLots() throws Exception {
        // Un lot de 200 prospects prend plus d'une seconde : le delai d'une ETA (800 ms) ne suffit pas
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"scores\":[{\"score\":72.5,\"modele\":\"logistique\"}],\"modele\":\"logistique\"}", 1200), "delaiMs", 800);
        var r = ia.scorerProspects(List.of(new ServiceIa.ProspectIa("RESTAURANT", 1.2, 40, 60, 3))).orElseThrow();
        assertEquals(72.5, r.scores().getFirst().score());
        assertTrue(recu.get().startsWith("/v1/prospection/score "));
    }

    @Test void lotsProposes() throws Exception {
        ServiceIaImpl ia = injecter(new ServiceIaImpl(), "url", demarrer(200, "{\"lots\":[{\"commandes\":[1,2],\"itineraire\":[\"C:1\",\"C:2\",\"L:1\",\"L:2\"]}],\"moteur\":\"exact\"}"), "delaiMs", 2000);
        var r = ia.proposerLots(new ServiceIa.DemandeLots(List.of(), Map.of("2", List.of(3L)), 1.5, 20, 35)).orElseThrow();
        assertEquals(List.of(1L, 2L), r.lots().getFirst().commandes());
        assertEquals("exact", r.moteur());
        assertTrue(recu.get().startsWith("/v1/lots "));
    }
}
