package com.fleetpulse.livraison.Model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import com.fleetpulse.livraison.Model.enums.*;

@Entity @Getter @Setter @NoArgsConstructor
@Table(indexes = { @Index(name = "idx_bi_commande_creation", columnList = "dateCreation"),
    @Index(name = "idx_bi_commande_partenaire", columnList = "partenaire_id,dateCreation"),
    @Index(name = "idx_bi_commande_livree", columnList = "livreeLe"),
    @Index(name = "idx_bi_commande_coursier", columnList = "livreur_id,livreeLe") })
public class Livraison {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String codeSuivi;   // reference de la commande
    @Column(nullable = false) private String adresse;
    @Column(nullable = false) private Double latitude;    // position GPS du lieu de livraison
    @Column(nullable = false) private Double longitude;
    @Column(nullable = false) private Instant creneauDebut;
    @Column(nullable = false) private Instant creneauFin;
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(30)")
    private StatutLivraison statut = StatutLivraison.EN_PREPARATION;
    // varchar et non ENUM MySQL : ddl-auto=update n'ajoute jamais de nouvelle valeur a un ENUM
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(20)")
    private ModePaiement modePaiement = ModePaiement.COD;
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(20)")
    private StatutPaiement statutPaiement = StatutPaiement.A_LA_LIVRAISON;
    private String stripePaymentIntentId;
    private String sessionCarte;
    @Column(length = 2048) private String urlPaiementCarte;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal montantAutoriseCarte;
    private boolean carteAnnulee;
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(20)")
    private TypeLivraison typeLivraison = TypeLivraison.PLANIFIEE;
    // Null pour les commandes historiques ; toute nouvelle commande client choisit PRIVEE par défaut.
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(20)")
    private ModeLivraison modeLivraison;
    private double distanceKm;             // depot -> adresse, calculee par le systeme
    private double fraisLivraison;         // tarif normal (cout de revient + marge)
    private double supplementImmediat;     // 0 pour un creneau planifie
    private double montantACollecter;      // total paye au livreur (COD)
    private Instant dateCreation = Instant.now();

    @ManyToOne(optional = false) private Client client;
    @ManyToOne private Partenaire partenaire;
    private String nomPartenaire;
    private String nomZone;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal montantArticles;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal total;
    @Column(length = 500) private String notes;
    @Column(unique = true, length = 180) private String cleIdempotence;
    private String empreinteRequete;
    // Sprint 2 bis : decision du partenaire (US-2B2)
    private Integer tempsPreparationMinutes;
    private Instant accepteeLe;
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(30)") private MotifRefus motifRefus;
    @Column(length = 300) private String commentaireRefus;
    // Sprint 2 bis : preparation (US-2B4, US-2B5)
    private Instant pretePrevueLe;               // fin de preparation annoncee au client
    private Integer nbAjustementsPreparation;    // null = 0 (commandes anterieures)
    private Instant preparationDebutLe;
    private Instant preteLe;
    // Sprint 2 bis : coursier charge de la collecte (affectation simple US-2B8, remplacee par le dispatch IA au Sprint 4)
    @ManyToOne private Livreur livreur;
    private Instant affecteeLe;
    // Sprint 2 bis : code de collecte imprime en QR sur l'etiquette du colis (US-2B10), utilise une fois (US-2B9)
    // US-308 / US-312 : echec de livraison declare par le coursier, puis sort decide par le responsable
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(30)") private MotifEchec motifEchec;
    @Column(length = 300) private String commentaireEchec;
    private Instant echecLe;
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(30)") private DecisionEchec decisionEchec;
    @Column(length = 300) private String commentaireDecisionEchec;
    private Instant decisionEchecLe;

    @Column(length = 12) private String codeCollecte;
    private Instant recupereeLe;   // US-2B9 : colis scanne par le coursier a la boutique (le code ne sert plus)
    // Sprint 3 : QR de remise du client (US-305) ; seul le dernier genere est valable
    @Column(length = 32) private String remiseNonce;
    private Instant remiseQrExpireLe;
    // Sprint 3 : remise au client (US-306) : montant reellement encaisse et ecart motive
    private Instant livreeLe;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal montantEncaisse;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal ecartEncaissement;   // encaisse - total
    @Column(length = 300) private String motifEcart;
    @Enumerated(EnumType.STRING) @Column(columnDefinition = "varchar(20)") private ModeRemise modeRemise;
    // Sprint 2 bis : annulation par le client (US-2B12)
    private Instant annuleeLe;
    @Column(length = 300) private String motifAnnulation;
    private Boolean annuleeParService;   // US-311 : annulation par le responsable (null/false : par le client)
    // Sprint 4 : lot de collectes confie a un coursier (US-403) et promesse de livraison figee a l'acceptation (US-406)
    @ManyToOne private Lot lot;
    @ManyToOne private GroupeQuartier groupeQuartier;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal fraisNormauxQuartier;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal fraisAnnoncesQuartier;
    @Column(precision = 14, scale = 3) private java.math.BigDecimal fraisFinauxQuartier;
    private boolean quartierSeule; // exclue de la tournée : départ unitaire sans nouvelle fenêtre d'attente
    private int voisinsQuartier;
    private Instant promesseLivraison;
    @Column(length = 10) private String sourcePromesse;   // IA ou REGLES

    /** Heure de fin annoncee ; repli acceptation + temps pour les commandes acceptees avant ce champ. */
    public Instant heurePretePrevue() {
        if (pretePrevueLe != null) return pretePrevueLe;
        return accepteeLe == null || tempsPreparationMinutes == null ? null : accepteeLe.plusSeconds(tempsPreparationMinutes * 60L);
    }
    public int ajustementsPreparation() { return nbAjustementsPreparation == null ? 0 : nbAjustementsPreparation; }
    @OneToMany(mappedBy = "commande", cascade = CascadeType.ALL, orphanRemoval = true)
    private java.util.List<LigneCommande> lignes = new java.util.ArrayList<>();

    public java.math.BigDecimal calculerTotal() {
        montantArticles = lignes.stream().map(LigneCommande::getSousTotal)
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
        total = montantArticles.add(java.math.BigDecimal.valueOf(fraisLivraison)).setScale(3);
        return total;
    }
}
