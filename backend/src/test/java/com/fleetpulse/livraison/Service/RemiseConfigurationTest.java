package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.fleetpulse.livraison.Config.ModeDemonstration;
import com.fleetpulse.livraison.Service.InterfaceImpl.JournalNotificationSender;
import com.fleetpulse.livraison.Service.InterfaceImpl.SecretRemiseImpl;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class RemiseConfigurationTest {
    @Test void secretHmacObligatoireEtAssezLong() {
        assertThrows(IllegalStateException.class,()->injecter(new SecretRemiseImpl(), "remise", null, "jwt", null));
        assertThrows(IllegalStateException.class,()->injecter(new SecretRemiseImpl(), "remise", "court", "jwt", ""));
        assertEquals("x".repeat(32),injecter(new SecretRemiseImpl(), "remise", "x".repeat(32), "jwt", null).valeur());
        // Sans APP_REMISE_SECRET, le secret JWT sert de cle ; un secret dedie l'emporte.
        assertEquals("j".repeat(40),injecter(new SecretRemiseImpl(), "remise", "", "jwt", "j".repeat(40)).valeur());
        assertEquals("r".repeat(32),injecter(new SecretRemiseImpl(), "remise", "r".repeat(32), "jwt", "j".repeat(40)).valeur());
    }
    @Test void passerelleDemoRefuseDeSimulerUnEnvoiHorsDemonstration() {
        ModeDemonstration demo=mock(ModeDemonstration.class); var sender=injecter(new JournalNotificationSender(), "demonstration", demo);
        assertEquals(503,assertThrows(ResponseStatusException.class,sender::verifierDisponible).getStatusCode().value());
        when(demo.estActif()).thenReturn(true);
        assertDoesNotThrow(()->sender.envoyerSms("+21620123456","Code de démonstration"));
        assertDoesNotThrow(()->sender.envoyerEmail("client@test.tn","Remise","Code de démonstration"));
    }
}
