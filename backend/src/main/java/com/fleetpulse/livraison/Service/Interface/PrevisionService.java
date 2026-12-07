package com.fleetpulse.livraison.Service.Interface;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Prevision de la demande (Sprint 8). */
public interface PrevisionService {
    /** Ligne du jeu de demande : une zone, une date, une heure. */
    record LigneDemande(Long zoneId, String date, int heure, int jourSemaine, boolean ferie, int partenairesOuverts, int commandes,
                               double pluieMm) { }

    /** Prevision pour un creneau : valeur attendue, fourchette a 80 % (min..max), contexte et source (ia ou moyenne). */
    record Prevision(Long zoneId, String zone, String date, int heure, double commandesPrevues, double commandesMin,
                            double commandesMax, boolean ferie, double pluieMm, String source) { }

    /** Alerte de sous-couverture : prevision superieure a la capacite des coursiers disponibles. */
    record AlerteCouverture(Long zoneId, String zone, String date, int heure, double commandesPrevues,
                                   double commandesMax, int coursiersDisponibles, double capaciteCommandes, int renfortRecommande) { }

    List<LigneDemande> jeuDemande(Instant depuis);

    List<Prevision> prevoir(LocalDate jour);

    List<AlerteCouverture> alertes(LocalDate jour);
}
