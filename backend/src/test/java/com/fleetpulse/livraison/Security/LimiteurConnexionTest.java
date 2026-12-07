package com.fleetpulse.livraison.Security;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;

import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class LimiteurConnexionTest {
    /** Horloge reglable : le temps avance sans attendre. */
    static class Horloge extends Clock {
        Instant maintenant = Instant.parse("2026-12-03T10:00:00Z");
        @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return maintenant; }
    }

    @Test void bloqueApresCinqEchecsPuisLibereQuandLaFenetreGlisse() {
        Horloge h = new Horloge();
        LimiteurConnexion l = injecter(new LimiteurConnexion(), "maxEchecs", 5, "maxEchecsIp", 30, "fenetreMinutes", 15, "compteurs", new LimiteurConnexion.EnMemoire(h));
        for (int i = 0; i < 4; i++) { l.verifier("Admin@Test.tn", "1.1.1.1"); l.echec("admin@test.tn ", "1.1.1.1"); }
        l.verifier("admin@test.tn", "1.1.1.1");                      // 4 echecs : encore autorise
        l.echec("admin@test.tn", "1.1.1.1");
        MarketplaceException e = assertThrows(MarketplaceException.class, () -> l.verifier("ADMIN@test.tn", "2.2.2.2"));
        assertEquals(429, e.getStatut());
        assertTrue(e.getMessage().contains("15 minutes"));
        h.maintenant = h.maintenant.plus(Duration.ofMinutes(15));    // le premier echec sort de la fenetre
        assertDoesNotThrow(() -> l.verifier("admin@test.tn", "1.1.1.1"));
    }

    @Test void uneConnexionReussieEffaceLesEchecsDeLIdentifiant() {
        LimiteurConnexion l = injecter(new LimiteurConnexion(), "maxEchecs", 2, "maxEchecsIp", 30, "fenetreMinutes", 15, "compteurs", new LimiteurConnexion.EnMemoire(new Horloge()));
        l.echec("client@test.tn", null);
        l.succes("client@test.tn");
        l.echec("client@test.tn", null);
        assertDoesNotThrow(() -> l.verifier("client@test.tn", null));
    }

    @Test void limiteParAdresseIpSurPlusieursIdentifiants() {
        LimiteurConnexion l = injecter(new LimiteurConnexion(), "maxEchecs", 5, "maxEchecsIp", 3, "fenetreMinutes", 15, "compteurs", new LimiteurConnexion.EnMemoire(new Horloge()));
        l.echec("a@test.tn", "9.9.9.9"); l.echec("b@test.tn", "9.9.9.9"); l.echec("c@test.tn", "9.9.9.9");
        assertThrows(MarketplaceException.class, () -> l.verifier("d@test.tn", "9.9.9.9"));
        assertDoesNotThrow(() -> l.verifier("d@test.tn", "8.8.8.8"));
    }

    @Test void secretJwtAbsentOuCourtEmpecheLeDemarrage() {
        JwtService jwt = new JwtService();
        ReflectionTestUtils.setField(jwt, "secret", "");
        IllegalStateException e = assertThrows(IllegalStateException.class, jwt::init);
        assertTrue(e.getMessage().contains("APP_JWT_SECRET"));
        ReflectionTestUtils.setField(jwt, "secret", "trop-court");
        assertThrows(IllegalStateException.class, jwt::init);
        ReflectionTestUtils.setField(jwt, "secret", "x".repeat(32));
        assertDoesNotThrow(jwt::init);
    }
}
