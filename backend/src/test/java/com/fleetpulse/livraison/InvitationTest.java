package com.fleetpulse.livraison;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.sun.net.httpserver.HttpServer;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Invitation d'un commerce par email : brouillon (IA ou modele standard), envoi (simule, demonstration), suivi.
 * Gemini et la messagerie sont des serveurs locaux ; aucun appel a Internet.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:invitation;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "app.sprint2.donnees-demo=false", "app.commandes.intervalle-secondes=0" })
class InvitationTest extends ParcoursSprint3 {
    static final String BON_MESSAGE = "Bonjour,\\n\\nNous aimerions accueillir votre restaurant sur FleetPulse. Vos plats seraient livrés dans tout le quartier."
            + "\\n\\nL'inscription est gratuite, le premier mois est sans commission et sans engagement. Seriez-vous disponible pour en parler ?";
    static HttpServer gemini;
    static ServerSocket smtp;
    static Path dossier;
    static volatile int statutGemini = 200;
    static volatile String messageGemini = BON_MESSAGE;
    static final List<String> demandes = Collections.synchronizedList(new ArrayList<>());
    static final List<String> cles = Collections.synchronizedList(new ArrayList<>());
    static final List<String> recus = Collections.synchronizedList(new ArrayList<>());

    @DynamicPropertySource static void serveurs(DynamicPropertyRegistry r) throws Exception {
        dossier = Files.createTempDirectory("invitation");
        gemini = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        gemini.createContext("/", e -> {
            demandes.add(new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            cles.add(e.getRequestHeaders().getFirst("x-goog-api-key"));
            String email = "{\"sujet\":\"Une invitation pour votre restaurant\",\"message\":\"" + messageGemini + "\"}";
            byte[] corps = ("{\"steps\":[{\"type\":\"thought\"},{\"type\":\"model_output\",\"content\":[{\"type\":\"text\",\"text\":"
                    + tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(email) + "}]}]}").getBytes(StandardCharsets.UTF_8);
            e.sendResponseHeaders(statutGemini, corps.length);
            e.getResponseBody().write(corps);
            e.close();
        });
        gemini.start();
        smtp = new ServerSocket(0);
        Thread.ofVirtual().start(InvitationTest::messagerie);
        r.add("app.invitation.gemini-url", () -> "http://127.0.0.1:" + gemini.getAddress().getPort() + "/");
        r.add("app.invitation.gemini-fichier", () -> dossier.resolve("gemini.txt").toString());
        r.add("app.invitation.smtp-fichier", () -> dossier.resolve("gmail.txt").toString());
        r.add("app.invitation.smtp-hote", () -> "127.0.0.1");
        r.add("app.invitation.smtp-port", () -> smtp.getLocalPort());
        r.add("app.invitation.smtp-tls", () -> false);
    }

    /** Serveur SMTP minimal : accepte tout et garde l'enveloppe et le contenu. */
    static void messagerie() {
        while (!smtp.isClosed()) {
            try (var s = smtp.accept(); var in = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8))) {
                OutputStream out = s.getOutputStream();
                repondre(out, "220 test");
                StringBuilder tout = new StringBuilder();
                boolean donnees = false;
                for (String l; (l = in.readLine()) != null; ) {
                    tout.append(l).append('\n');
                    if (donnees) {
                        if (l.equals(".")) { donnees = false; recus.add(tout.toString()); repondre(out, "250 ok"); }
                    } else if (l.equalsIgnoreCase("DATA")) { donnees = true; repondre(out, "354 envoyez"); }
                    else if (l.equalsIgnoreCase("QUIT")) { repondre(out, "221 fin"); break; }
                    else repondre(out, "250 ok");
                }
            } catch (IOException e) { /* connexion ou serveur ferme */ }
        }
    }
    static void repondre(OutputStream out, String l) throws IOException { out.write((l + "\r\n").getBytes(StandardCharsets.US_ASCII)); out.flush(); }

    @AfterAll static void fermer() throws Exception { gemini.stop(0); smtp.close(); }

    @BeforeEach void sansSecret() throws Exception {
        Files.deleteIfExists(dossier.resolve("gemini.txt"));
        Files.deleteIfExists(dossier.resolve("gmail.txt"));
        statutGemini = 200;
        messageGemini = BON_MESSAGE;
        demandes.clear(); cles.clear(); recus.clear();
    }

    void cleGemini() throws Exception { Files.writeString(dossier.resolve("gemini.txt"), "﻿cle-de-test \r\n"); }
    void boiteMail() throws Exception { Files.writeString(dossier.resolve("gmail.txt"), "responsable@exemple.test\r\nabcd efgh ijkl mnop\r\n"); }

    long prospect(String nom) throws Exception {
        succes(201, appel("POST", "/admin/prospects/import", Map.of("source", "SAISIE_TERRAIN", "lignes", List.of(
                Map.of("nom", nom, "categorie", "RESTAURANT", "adresse", "Rue test", "latitude", latCommerce, "longitude", lngCommerce))), admin));
        for (var p : succes(200, appel("GET", "/admin/prospects", null, admin))) if (nom.equals(p.get("nom").asString())) return p.get("id").asLong();
        throw new AssertionError("prospect absent");
    }
    tools.jackson.databind.JsonNode brouillon(long id) throws Exception { return succes(200, appel("POST", "/admin/prospects/" + id + "/invitation/brouillon", null, admin)); }
    String statut(long id) throws Exception {
        for (var p : succes(200, appel("GET", "/admin/prospects", null, admin))) if (p.get("id").asLong() == id) return p.get("statut").asString();
        throw new AssertionError("prospect absent");
    }

    @Test void sansCleLeModeleStandardEstPropose() throws Exception {
        var b = brouillon(prospect("Grill Sans Cle"));
        assertEquals("MODELE", b.get("source").asString());
        assertEquals("SIMULE", b.get("mode").asString());
        assertTrue(b.get("message").asString().contains("Grill Sans Cle"));
        assertTrue(b.get("message").asString().contains("premier mois sans commission"));
        assertTrue(b.get("message").asString().endsWith("Cordialement,\nLe Responsable de FleetPulse"));
        assertTrue(demandes.isEmpty());
    }

    @Test void lIaRedigeSansRecevoirDeDonneeInterne() throws Exception {
        cleGemini();
        long id = prospect("Grill Gemini");
        var b = brouillon(id);
        assertEquals("IA", b.get("source").asString());
        assertEquals("gemini-3.6-flash", b.get("modele").asString());
        assertTrue(b.get("message").asString().endsWith("Cordialement,\nLe Responsable de FleetPulse"), "signature ajoutée par le backend");
        assertEquals("cle-de-test", cles.getFirst(), "clé lue sans marque d'octets ni espace");
        assertTrue(demandes.getFirst().contains("Grill Gemini"));
        for (String interdit : List.of("score", "clientsZone", "latitude", "Rue test", "admin@")) assertFalse(demandes.getFirst().contains(interdit), interdit);
        assertEquals("A_CONTACTER", statut(id), "proposer un brouillon n'envoie rien et ne change pas le statut");
    }

    @Test void texteInventeOuServiceEnPanneDonnentLeModeleStandard() throws Exception {
        cleGemini();
        long id = prospect("Grill Repli");
        for (String invente : List.of("Nos partenaires gagnent 30 % de plus.", "Voir https://exemple.test", "Appelez le 71 000 000")) {
            messageGemini = BON_MESSAGE + " " + invente;
            demandes.clear();
            assertEquals("MODELE", brouillon(id).get("source").asString(), invente);
            assertEquals(2, demandes.size(), "un second modèle est essayé avant le repli");
        }
        messageGemini = BON_MESSAGE;
        statutGemini = 503;
        demandes.clear();
        var b = brouillon(id);
        assertEquals("MODELE", b.get("source").asString());
        assertFalse(b.get("avertissement").asString().isBlank());
        assertEquals(8, demandes.size(), "modèles saturés : quatre modèles, deux tours");
        statutGemini = 403;
        demandes.clear();
        assertTrue(brouillon(id).get("avertissement").asString().contains("refusée"));
        assertEquals(1, demandes.size(), "clé refusée : inutile d'insister");
    }

    @Test void enDemonstrationLEmailPartAuResponsableJamaisAuCommerce() throws Exception {
        boiteMail();
        long id = prospect("Grill Demo");
        var b = brouillon(id);
        assertEquals("DEMO", b.get("mode").asString());
        assertEquals("re•••@exemple.test", b.get("adresseDemo").asString(), "adresse masquée à l'écran");

        var envoi = succes(201, appel("POST", "/admin/prospects/" + id + "/invitation",
                Map.of("destinataire", "contact@commerce.test", "sujet", "Objet\r\nBcc: autre@exemple.test", "message", "Bonjour, texte modifié."), admin));
        assertEquals("DEMO", envoi.get("mode").asString());
        assertEquals("CONTACTE", statut(id));
        assertEquals(1, recus.size());
        String email = recus.getFirst();
        assertTrue(email.contains("RCPT TO:<responsable@exemple.test>"), email);
        assertFalse(email.contains("contact@commerce.test"), "rien au commerce");
        assertEquals(1, email.split("RCPT TO", -1).length - 1, "un seul destinataire");
        assertFalse(email.contains("\nBcc:"), "pas d'en-tête injecté par l'objet");

        var historique = succes(200, appel("GET", "/admin/prospects/" + id + "/invitations", null, admin));
        assertEquals(1, historique.size());
        assertEquals("Bonjour, texte modifié.", historique.get(0).get("message").asString());

        succes(409, appel("POST", "/admin/prospects/" + id + "/invitation", Map.of("sujet", "Encore", "message", "Encore"), admin));
        succes(409, appel("POST", "/admin/prospects/" + id + "/invitation/brouillon", null, admin));
        assertEquals(1, recus.size(), "un commerce déjà contacté ne reçoit pas une seconde invitation");
    }

    @Test void sansBoiteMailLEnvoiEstSimule() throws Exception {
        long id = prospect("Grill Simule");
        var envoi = succes(201, appel("POST", "/admin/prospects/" + id + "/invitation", Map.of("sujet", "Objet", "message", "Message"), admin));
        assertEquals("SIMULE", envoi.get("mode").asString());
        verify(notifications).envoyerEmail(eq("Grill Simule"), eq("Objet"), eq("Message"));
        assertTrue(recus.isEmpty());
    }

    @Test void echecOuSaisieInvalideNeChangentRien() throws Exception {
        long id = prospect("Grill Echec");
        String route = "/admin/prospects/" + id + "/invitation";
        succes(400, appel("POST", route, Map.of("sujet", " ", "message", "Message"), admin));
        succes(400, appel("POST", route, Map.of("sujet", "Objet", "message", ""), admin));
        succes(400, appel("POST", route, Map.of("destinataire", "pas-une-adresse", "sujet", "Objet", "message", "Message"), admin));
        doThrow(new com.fleetpulse.livraison.Service.MarketplaceException(503, "ENVOI_IMPOSSIBLE", "panne")).when(notifications).envoyerEmail(any(), any(), any());
        succes(503, appel("POST", route, Map.of("sujet", "Objet", "message", "Message"), admin));
        assertEquals("A_CONTACTER", statut(id));
        assertEquals(0, succes(200, appel("GET", "/admin/prospects/" + id + "/invitations", null, admin)).size());
        assertEquals(403, appel("POST", route, Map.of("sujet", "Objet", "message", "Message"), client).status(), "réservé au responsable");
    }
}
