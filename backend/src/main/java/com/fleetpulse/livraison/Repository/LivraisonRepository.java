package com.fleetpulse.livraison.Repository;

import com.fleetpulse.livraison.Model.Livraison;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LivraisonRepository extends JpaRepository<Livraison, Long> {
    /**
     * Vue legere d'une commande pour les agregats (previsions, pilote, prospection). Les @ManyToOne de Livraison sont
     * EAGER : charger les entites sur 90 jours declenchait des milliers de requetes (client, lot, coursier...).
     */
    interface ResumeCommande {
        Long getId();
        Instant getDateCreation();
        Long getPartenaireId();
        Long getZoneId();
        Long getClientId();
        com.fleetpulse.livraison.Model.enums.StatutLivraison getStatut();
        com.fleetpulse.livraison.Model.enums.MotifRefus getMotifRefus();
        Instant getLivreeLe();
        Instant getPromesseLivraison();
        Double getLatitude();
        Double getLongitude();
    }

    /** Commandes creees depuis une date, d'un commerce rattache a une zone, sans charger d'entite. */
    @org.springframework.data.jpa.repository.Query("select c.id as id, c.dateCreation as dateCreation, p.id as partenaireId, "
            + "z.id as zoneId, c.client.id as clientId, c.statut as statut, c.motifRefus as motifRefus, c.livreeLe as livreeLe, "
            + "c.promesseLivraison as promesseLivraison, c.latitude as latitude, c.longitude as longitude "
            + "from Livraison c join c.partenaire p join p.zone z where c.dateCreation >= :depuis order by c.dateCreation asc, c.id asc")
    List<ResumeCommande> resumesDepuis(Instant depuis);

    List<Livraison> findAllByModePaiement(com.fleetpulse.livraison.Model.enums.ModePaiement mode);
    Optional<Livraison> findByCleIdempotence(String cleIdempotence);
    long countByClientIdAndStatutIn(Long id, java.util.Collection<com.fleetpulse.livraison.Model.enums.StatutLivraison> statuts);
    Optional<Livraison> findFirstByClientIdOrderByDateCreationDesc(Long id);
    /**
     * Vue responsable : commandes creees depuis {@code depuis} et commandes encore en cours, quelle que soit leur date.
     * Les relations affichees sont chargees dans la meme requete (sinon une requete par commande).
     */
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"client", "partenaire", "livreur", "lot", "groupeQuartier", "lignes"})
    @org.springframework.data.jpa.repository.Query("select distinct l from Livraison l where l.dateCreation >= :depuis or l.statut not in :terminees order by l.dateCreation desc")
    List<Livraison> recentesOuEnCours(@org.springframework.data.repository.query.Param("depuis") Instant depuis,
            @org.springframework.data.repository.query.Param("terminees") java.util.Collection<com.fleetpulse.livraison.Model.enums.StatutLivraison> terminees);

    List<Livraison> findAllByClientEmailOrderByDateCreationDesc(String email);
    List<Livraison> findTop50ByLivreurIdAndStatutOrderByLivreeLeDescIdDesc(Long livreurId,
            com.fleetpulse.livraison.Model.enums.StatutLivraison statut);

    // Serialise les decisions concurrentes sur une meme commande (double clic, deux appareils)
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select l from Livraison l where l.id = :id")
    Optional<Livraison> verrouiller(Long id);

    List<Livraison> findAllByPartenaireIdOrderByDateCreationDesc(Long partenaireId);
    List<Livraison> findAllByPartenaireIdAndStatutInOrderByDateCreationDesc(Long partenaireId,
            java.util.Collection<com.fleetpulse.livraison.Model.enums.StatutLivraison> statuts);
    List<Livraison> findTop50ByPartenaireIdAndStatutInOrderByDateCreationDesc(Long partenaireId,
            java.util.Collection<com.fleetpulse.livraison.Model.enums.StatutLivraison> statuts);

    // US-2B8 : missions d'un coursier et commandes pretes encore sans coursier
    List<Livraison> findAllByLivreurIdAndStatutInOrderByAffecteeLeAsc(Long livreurId,
            java.util.Collection<com.fleetpulse.livraison.Model.enums.StatutLivraison> statuts);
    long countByLivreurIdAndStatutIn(Long livreurId, java.util.Collection<com.fleetpulse.livraison.Model.enums.StatutLivraison> statuts);
    List<Livraison> findAllByStatutAndLivreurIsNullAndPartenaireZoneIdInOrderByPreteLeAsc(
            com.fleetpulse.livraison.Model.enums.StatutLivraison statut, java.util.Collection<Long> zoneIds);

    // Sprint 4 : dispatch par lots (US-402 a US-407) et entrepot (US-401)
    List<Livraison> findAllByLotIdOrderByIdAsc(Long lotId);
    List<Livraison> findAllByStatutAndLivreurIsNullOrderByPreteLeAscIdAsc(com.fleetpulse.livraison.Model.enums.StatutLivraison statut);
    List<Livraison> findTop20ByPartenaireIdAndPreteLeIsNotNullAndAccepteeLeIsNotNullOrderByPreteLeDesc(Long partenaireId);
    List<Livraison> findAllByStatutAndLivreeLeGreaterThanEqualOrderByLivreeLeAsc(
            com.fleetpulse.livraison.Model.enums.StatutLivraison statut, java.time.Instant depuis);

    // Sprint 7 : echecs declares (a traiter et deja arbitres), du plus recent au plus ancien
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"client", "partenaire", "livreur", "lot", "groupeQuartier"})
    List<Livraison> findAllByEchecLeNotNullOrderByEchecLeDesc();

    // US-2B6 : commandes sans reponse du partenaire
    List<Livraison> findAllByStatutAndDateCreationBefore(com.fleetpulse.livraison.Model.enums.StatutLivraison statut, Instant avant);

    // Sprint 8 : jeu de demande par zone et creneau (toutes commandes creees depuis la date)
    List<Livraison> findAllByDateCreationGreaterThanEqualOrderByDateCreationAsc(Instant depuis);
}
