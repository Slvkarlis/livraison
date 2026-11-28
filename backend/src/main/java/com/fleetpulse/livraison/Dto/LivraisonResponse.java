package com.fleetpulse.livraison.Dto;

import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Model.enums.ModePaiement;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Model.enums.StatutPaiement;
import com.fleetpulse.livraison.Model.enums.TypeLivraison;
import java.time.Instant;

public record LivraisonResponse(
        Long id,
        String codeSuivi,
        String clientEmail,
        String adresse,
        Double latitude,
        Double longitude,
        Instant creneauDebut,
        Instant creneauFin,
        TypeLivraison typeLivraison,
        ModePaiement modePaiement,
        StatutPaiement statutPaiement,
        double distanceKm,
        double fraisLivraison,
        double supplementImmediat,
        double montantTotal,          // articles + frais ; ancien repli pour les commandes historiques
        double montantACollecter,     // a encaisser par le livreur : 0 si deja paye par carte
        StatutLivraison statut,
        Instant dateCreation,
        Long partenaireId,
        String nomPartenaire,
        String zoneNom,
        java.math.BigDecimal montantArticles,
        java.util.List<MarketplaceDto.LigneVue> lignes,
        String notes,
        Integer tempsPreparationMinutes,   // US-2B2 : annonce a l'acceptation
        Instant accepteeLe,
        com.fleetpulse.livraison.Model.enums.MotifRefus motifRefus,
        String commentaireRefus,
        Instant pretePrevueLe,             // US-2B4 : fin de preparation annoncee (ajustable)
        Instant preparationDebutLe,
        Instant preteLe,
        Instant annuleeLe,                 // US-2B12
        String motifAnnulation,
        String livreurPrenom,              // US-2B8 : coursier charge de la collecte
        Instant recupereeLe,               // US-2B9 : colis pris en charge a la boutique
        Instant livreeLe,                  // US-306 : remise validee
        java.math.BigDecimal montantEncaisse,
        boolean annuleeParService,
        Long groupeQuartierId, int voisinsQuartier, java.math.BigDecimal fraisNormauxQuartier,
        java.math.BigDecimal fraisAnnoncesQuartier, Instant expirationQuartier, String urlPaiementCarte,
        Double latitudeCommerce, Double longitudeCommerce, com.fleetpulse.livraison.Model.enums.ModeLivraison modeLivraison) {

    public static LivraisonResponse from(Livraison livraison) {
        return new LivraisonResponse(
                livraison.getId(),
                livraison.getCodeSuivi(),
                livraison.getClient().getEmail(),
                livraison.getAdresse(),
                livraison.getLatitude(),
                livraison.getLongitude(),
                livraison.getCreneauDebut(),
                livraison.getCreneauFin(),
                livraison.getTypeLivraison(),
                livraison.getModePaiement(),
                livraison.getStatutPaiement(),
                livraison.getDistanceKm(),
                livraison.getFraisLivraison(),
                livraison.getSupplementImmediat(),
                total(livraison),
                livraison.getMontantACollecter(),
                livraison.getStatut(),
                livraison.getDateCreation(),
                livraison.getPartenaire() == null ? null : livraison.getPartenaire().getId(),
                livraison.getNomPartenaire(), livraison.getNomZone(), livraison.getMontantArticles(),
                livraison.getLignes().stream().map(MarketplaceDto.LigneVue::from).toList(), livraison.getNotes(),
                livraison.getTempsPreparationMinutes(), livraison.getAccepteeLe(), livraison.getMotifRefus(), livraison.getCommentaireRefus(),
                livraison.heurePretePrevue(), livraison.getPreparationDebutLe(), livraison.getPreteLe(),
                livraison.getAnnuleeLe(), livraison.getMotifAnnulation(),
                livraison.getLivreur() == null ? null : livraison.getLivreur().getPrenom(), livraison.getRecupereeLe(),
                livraison.getLivreeLe(), livraison.getMontantEncaisse(), Boolean.TRUE.equals(livraison.getAnnuleeParService()),
                livraison.getGroupeQuartier() == null ? null : livraison.getGroupeQuartier().getId(), livraison.getVoisinsQuartier(),
                livraison.getFraisNormauxQuartier(), livraison.getFraisAnnoncesQuartier(),
                livraison.getGroupeQuartier() == null ? null : livraison.getGroupeQuartier().getExpiration(), livraison.getUrlPaiementCarte(),
                livraison.getPartenaire() == null ? null : livraison.getPartenaire().getLatitude(),
                livraison.getPartenaire() == null ? null : livraison.getPartenaire().getLongitude(), livraison.getModeLivraison());
    }

    /** Commandes creees avant la tarification automatique : seul montantACollecter etait renseigne. */
    public static double total(Livraison livraison) {
        if (livraison.getTotal() != null) return livraison.getTotal().doubleValue();
        double total = livraison.getFraisLivraison() + livraison.getSupplementImmediat();
        return total > 0 ? Math.round(total * 10) / 10.0 : livraison.getMontantACollecter();
    }
}
