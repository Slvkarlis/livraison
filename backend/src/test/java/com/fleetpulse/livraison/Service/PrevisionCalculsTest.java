package com.fleetpulse.livraison.Service;

import static org.junit.jupiter.api.Assertions.*;

import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Service.InterfaceImpl.PrevisionServiceImpl;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Calculs de la prevision de demande : commerces ouverts (connus d'avance) et fourchette de repli. */
class PrevisionCalculsTest {
    static Partenaire commerce(Integer ouverture, Integer fermeture, int jours) {
        Partenaire p = new Partenaire(); p.setHeureOuverture(ouverture); p.setHeureFermeture(fermeture); p.setJoursOuverts(jours); return p;
    }

    @Test void commercesOuvertsSelonHorairesEtJours() {
        LocalDate lundi = LocalDate.of(2026, 11, 30), dimanche = LocalDate.of(2026, 12, 6);
        Partenaire restaurant = commerce(11 * 60, 23 * 60, 127);
        Partenaire boulangerie = commerce(7 * 60, 13 * 60, 0b0111111);   // ferme le dimanche
        Partenaire sansHoraires = commerce(null, null, 127);
        Partenaire nuit = commerce(20 * 60, 2 * 60, 127);                // ouvert apres minuit
        List<Partenaire> tous = List.of(restaurant, boulangerie, sansHoraires, nuit);
        assertEquals(2, PrevisionServiceImpl.ouverts(tous, lundi, 10), "10 h : boulangerie et sans horaires");
        assertEquals(3, PrevisionServiceImpl.ouverts(tous, lundi, 12));
        assertEquals(2, PrevisionServiceImpl.ouverts(tous, dimanche, 12), "dimanche : boulangerie fermee");
        assertEquals(3, PrevisionServiceImpl.ouverts(tous, lundi, 21), "restaurant, sans horaires, ouvert la nuit");
    }

    @Test void fourchetteDeRepliEncadreLaMoyenne() {
        assertEquals(0, PrevisionServiceImpl.fourchetteBasse(0));
        assertEquals(0, PrevisionServiceImpl.fourchetteHaute(0));
        assertTrue(PrevisionServiceImpl.fourchetteBasse(9) < 9 && PrevisionServiceImpl.fourchetteHaute(9) > 9);
        assertEquals(5, PrevisionServiceImpl.fourchetteBasse(9));   // 9 - 1,28 x 3 = 5,2
        assertEquals(13, PrevisionServiceImpl.fourchetteHaute(9));  // 9 + 3,84 = 12,8
    }
}
