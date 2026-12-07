package com.fleetpulse.livraison.Dto;

import com.fleetpulse.livraison.Model.Prospect;
import com.fleetpulse.livraison.Model.enums.StatutProspect;
import java.time.Instant;
import java.util.List;

/** Contrats de la prospection (Sprint 8, US-801 a US-806). Aucune donnee personnelle de client n'y figure. */
public final class ProspectDto {
    private ProspectDto() { }

    /** source : REGISTRE_COMMERCE, PARTENAIRE_RECOMMANDE, SAISIE_TERRAIN ou IMPORT_AUTORISE. */
    public record ImportRequest(String source, List<LigneImport> lignes) { }

    public record LigneImport(String nom, String categorie, String adresse, Double latitude, Double longitude) { }

    /** scores : prospects notes juste apres l'import (le score n'attend plus un clic). */
    public record ImportVue(int crees, List<String> erreurs, int scores) {
        public ImportVue(int crees, List<String> erreurs) { this(crees, erreurs, 0); }
    }

    public record ChangementStatut(StatutProspect statut, String commentaire) { }

    public record ProspectVue(Long id, String nom, String categorie, String adresse, Double latitude, Double longitude,
                              String zone, String source, StatutProspect statut, Double score, String scoreModele,
                              Instant statutLe, String commentaire, Long decouverteId, Instant creeLe,
                              String osmId, String telephone, String siteWeb, String horaires, Contexte contexte) {
        public static ProspectVue from(Prospect p) {
            return new ProspectVue(p.getId(), p.getNom(), p.getCategorie(), p.getAdresse(), p.getLatitude(), p.getLongitude(),
                    p.getZone() == null ? null : p.getZone().getNom(), p.getSource(), p.getStatut(), p.getScore(),
                    p.getScoreModele(), p.getStatutLe(), p.getCommentaire(), p.getDecouverteId(), p.getCreeLe(),
                    p.getOsmId(), p.getTelephone(), p.getSiteWeb(), p.getHoraires(),
                    new Contexte(p.getClientsZone(), p.getCouvertureZonePct(), p.getConcurrentsProches(), p.getDistanceClientsKm()));
        }
    }

    /** Les 4 entrees du score, figees a l'ajout (fiche du prospect : « pourquoi ce score »). */
    public record Contexte(int clientsZone, double couvertureZonePct, int concurrentsProches, double distanceClientsKm) { }

    /** Une execution de la decouverte automatique (ecran Prospection, carte « Derniere decouverte »). */
    public record DecouverteVue(Long id, String statut, String declencheur, Instant debut, Instant fin, int zonesTotal,
                                int zonesAnalysees, int zonesEnErreur, String zoneCourante, int commercesTrouves, int nouveaux,
                                int doublons, int dejaPartenaires, int sansNom, int scoresRecalcules, String modeleScore, String message) {
        public static DecouverteVue from(com.fleetpulse.livraison.Model.DecouverteProspects d) {
            return new DecouverteVue(d.getId(), d.getStatut().name(), d.getDeclencheur().name(), d.getDebut(), d.getFin(), d.getZonesTotal(),
                    d.getZonesAnalysees(), d.getZonesEnErreur(), d.getZoneCourante(), d.getCommercesTrouves(), d.getNouveaux(),
                    d.getDoublons(), d.getDejaPartenaires(), d.getSansNom(), d.getScoresRecalcules(), d.getModeleScore(), d.getMessage());
        }
    }

    /** auto : planification active ; prochaine : prochaine execution planifiee (null si auto est coupe). */
    public record EtatDecouverte(boolean auto, boolean enCours, Instant prochaine, String frequence, DecouverteVue derniere,
                                 List<DecouverteVue> historique, int nouveauxRecents) { }

    /** Email propose. source : IA ou MODELE ; mode : SIMULE, DEMO ou REEL ; adresseDemo : adresse masquee qui recoit tout en DEMO. */
    public record BrouillonInvitation(String sujet, String message, String source, String modele, String avertissement,
                                      String mode, String adresseDemo) { }

    /** Email valide par le responsable. destinataire : adresse du commerce, facultative hors mode REEL. */
    public record EnvoiInvitation(String destinataire, String sujet, String message) { }

    public record InvitationVue(Long id, String destinataire, String sujet, String message, String mode, String envoyePar, Instant envoyeLe) {
        public static InvitationVue from(com.fleetpulse.livraison.Model.InvitationProspect i) {
            return new InvitationVue(i.getId(), i.getDestinataire(), i.getSujet(), i.getMessage(), i.getMode(), i.getEnvoyePar(), i.getEnvoyeLe());
        }
    }

    /** Ligne du jeu d'entrainement du score (CONTRATS.md, section prospection). */
    public record LigneProspection(Long id, String categorie, double distanceClientsKm, int clientsZone, double couvertureZonePct,
                                   int concurrentsProches, boolean converti) { }
}
