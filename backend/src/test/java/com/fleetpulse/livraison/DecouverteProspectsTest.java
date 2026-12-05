package com.fleetpulse.livraison;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

/**
 * Decouverte automatique de prospects de bout en bout : un faux serveur Overpass local renvoie des commerces OSM ;
 * l'execution les trie, ajoute les nouveaux, les note, et une seconde execution n'ajoute rien.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:decouverteprospects;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "app.sprint2.donnees-demo=false", "app.commandes.intervalle-secondes=0", "app.commandes.actives-max=10" })
class DecouverteProspectsTest extends ParcoursSprint3 {
    static final HttpServer OVERPASS;
    static final AtomicInteger STATUT = new AtomicInteger(200);
    static final AtomicReference<String> REQUETE = new AtomicReference<>("");
    static volatile String corps = "{\"elements\":[]}";

    static {
        try {
            OVERPASS = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            OVERPASS.createContext("/api/interpreter", e -> {
                REQUETE.set(new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                byte[] b = corps.getBytes(StandardCharsets.UTF_8);
                e.sendResponseHeaders(STATUT.get(), b.length);
                e.getResponseBody().write(b);
                e.close();
            });
            OVERPASS.start();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    @DynamicPropertySource static void overpass(DynamicPropertyRegistry r) {
        r.add("app.prospection.overpass-urls", () -> "http://127.0.0.1:" + OVERPASS.getAddress().getPort() + "/api/interpreter");
    }

    @AfterAll static void arreter() { OVERPASS.stop(0); }

    static String noeud(long id, String nom, String shop, double lat, double lng) {
        return "{\"type\":\"node\",\"id\":" + id + ",\"lat\":" + lat + ",\"lon\":" + lng + ",\"tags\":{" + (nom == null ? "" : "\"name\":\"" + nom + "\",") + "\"shop\":\"" + shop + "\"}}";
    }

    JsonNode attendreFin() throws Exception {
        for (int i = 0; i < 100; i++) {
            JsonNode etat = succes(200, appel("GET", "/admin/prospects/decouverte", null, admin));
            if (!etat.get("enCours").asBoolean() && !"EN_COURS".equals(etat.get("derniere").get("statut").asString())) return etat;
            Thread.sleep(100);
        }
        fail("la découverte ne s'est pas terminée");
        return null;
    }

    @Test void decouverteAjouteNoteEtNeDoublePas() throws Exception {
        // Zone du parcours : [lat, lat+1] x [20, 21] ; le commerce partenaire « Commerce S3 » est au centre
        double lat = latCommerce - .5;
        succes(201, appel("POST", "/admin/prospects/import", Map.of("source", "SAISIE_TERRAIN", "lignes", List.of(
                Map.of("nom", "Pizzeria Déjà Là", "categorie", "RESTAURANT", "adresse", "Rue test", "latitude", lat + .2, "longitude", 20.2))), admin));
        corps = "{\"elements\":[" + String.join(",",
                noeud(101, "Boulangerie Découverte " + lat, "bakery", lat + .1, 20.1),
                noeud(102, "Épicerie Nouvelle " + lat, "convenience", lat + .3, 20.3),
                noeud(103, null, "bakery", lat + .4, 20.4),
                noeud(104, "Pizzeria deja la", "convenience", lat + .2001, 20.2001),
                noeud(105, "Commerce S3", "convenience", latCommerce + .0002, lngCommerce),
                noeud(106, "Hors zone", "bakery", lat - 3, 20.5)) + "]}";
        STATUT.set(200);

        JsonNode lance = succes(202, appel("POST", "/admin/prospects/decouverte", null, admin));
        assertEquals("MANUEL", lance.get("declencheur").asString());
        JsonNode d = attendreFin().get("derniere");
        assertTrue(REQUETE.get().startsWith("data="), "requête Overpass envoyée en formulaire");
        assertTrue(List.of("TERMINEE", "PARTIELLE").contains(d.get("statut").asString()), d.toString());
        assertTrue(d.get("nouveaux").asInt() >= 2, d.toString());
        assertTrue(d.get("doublons").asInt() >= 1 && d.get("dejaPartenaires").asInt() >= 1 && d.get("sansNom").asInt() >= 1, d.toString());
        assertTrue(d.get("scoresRecalcules").asInt() >= 3, "nouveaux et prospects ouverts notés dans la foulée");
        assertEquals("regle", d.get("modeleScore").asString(), "sans service d'IA : règle de repli");

        JsonNode liste = succes(200, appel("GET", "/admin/prospects", null, admin));
        JsonNode boulangerie = null;
        for (JsonNode p : liste) if (p.get("nom").asString().equals("Boulangerie Découverte " + lat)) boulangerie = p;
        assertNotNull(boulangerie, "commerce ajouté");
        assertEquals("BOULANGERIE", boulangerie.get("categorie").asString());
        assertEquals("OPENSTREETMAP", boulangerie.get("source").asString());
        assertEquals(d.get("id").asLong(), boulangerie.get("decouverteId").asLong());
        assertFalse(boulangerie.get("score").isNull(), "noté sans clic");
        for (JsonNode p : liste) assertNotEquals("Hors zone", p.get("nom").asString());

        succes(202, appel("POST", "/admin/prospects/decouverte", null, admin));
        JsonNode etat = attendreFin();
        assertEquals(0, etat.get("derniere").get("nouveaux").asInt(), "seconde passe : tout est déjà connu");
        assertTrue(etat.get("nouveauxRecents").asInt() >= 2);
        assertTrue(etat.get("historique").size() >= 2);
        assertFalse(etat.get("auto").asBoolean(), "planification coupée dans les tests");
        assertTrue(etat.get("prochaine").isNull());
    }

    @Test void serveurEnErreurDonneUneDecouverteEnEchec() throws Exception {
        STATUT.set(504);
        try {
            succes(202, appel("POST", "/admin/prospects/decouverte", null, admin));
            JsonNode d = attendreFin().get("derniere");
            assertEquals("ECHEC", d.get("statut").asString());
            assertEquals(0, d.get("nouveaux").asInt());
            assertTrue(d.get("message").asString().contains("HTTP 504"), d.toString());
        } finally { STATUT.set(200); }
    }

    @Test void importManuelEstNoteImmediatement() throws Exception {
        JsonNode vue = succes(201, appel("POST", "/admin/prospects/import", Map.of("source", "SAISIE_TERRAIN", "lignes", List.of(
                Map.of("nom", "Librairie Notée " + latCommerce, "categorie", "AUTRE", "adresse", "Rue test", "latitude", latCommerce, "longitude", 20.3))), admin));
        assertTrue(vue.get("scores").asInt() >= 1);
        for (JsonNode p : succes(200, appel("GET", "/admin/prospects", null, admin)))
            if (p.get("nom").asString().equals("Librairie Notée " + latCommerce)) assertFalse(p.get("score").isNull());
    }

    @Test void reserveAuxOperations() throws Exception {
        assertEquals(403, appel("POST", "/admin/prospects/decouverte", null, client).status());
    }
}
