package com.fleetpulse.livraison.Service;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class JoursFeriesTest {
    @Test void fetesFixesEtReligieuses() {
        assertTrue(JoursFeries.estFerie(LocalDate.of(2026, 10, 15)));
        assertTrue(JoursFeries.estFerie(LocalDate.of(2027, 8, 13)), "fete fixe : toutes les annees");
        assertEquals("Mouled", JoursFeries.libelle(LocalDate.of(2026, 8, 25)).orElseThrow());
        assertFalse(JoursFeries.estFerie(LocalDate.of(2026, 10, 16)));
        assertFalse(JoursFeries.estFerie(null));
    }
}
