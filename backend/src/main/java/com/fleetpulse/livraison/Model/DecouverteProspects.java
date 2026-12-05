package com.fleetpulse.livraison.Model;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Une execution de la decouverte automatique de commerces (OpenStreetMap, puis score par l'IA).
 * Les compteurs avancent pendant l'execution : l'ecran Prospection affiche la progression zone par zone.
 */
@Entity @Getter @NoArgsConstructor
@Table(name = "decouverte_prospects", indexes = @Index(name = "idx_decouverte_debut", columnList = "debut"))
public class DecouverteProspects {
    public enum Statut { EN_COURS, TERMINEE, PARTIELLE, ECHEC }
    public enum Declencheur { AUTOMATIQUE, MANUEL }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private Instant debut;
    private Instant fin;
    @Enumerated(EnumType.STRING) @Column(nullable = false, columnDefinition = "varchar(12)") private Statut statut = Statut.EN_COURS;
    @Enumerated(EnumType.STRING) @Column(nullable = false, columnDefinition = "varchar(12)") private Declencheur declencheur;
    private int zonesTotal;
    private int zonesAnalysees;
    private int zonesEnErreur;
    @Column(length = 100) private String zoneCourante;
    private int commercesTrouves;       // elements renvoyes par OpenStreetMap dans les zones
    private int nouveaux;               // prospects crees
    private int doublons;               // deja connus (meme objet OSM, ou meme nom a moins de 60 m)
    private int dejaPartenaires;        // commerces deja inscrits sur FleetPulse
    private int sansNom;                // objets OSM sans nom : inutilisables pour un demarchage
    private int scoresRecalcules;
    @Column(length = 30) private String modeleScore;   // ia:<modele> ou regle
    @Column(length = 300) private String message;

    public DecouverteProspects(Declencheur declencheur, int zonesTotal, Instant debut) {
        this.declencheur = declencheur;
        this.zonesTotal = zonesTotal;
        this.debut = debut;
    }

    public void zoneEnCours(String nom) { this.zoneCourante = nom; }

    public void zoneTerminee(int trouves, int nouveaux, int doublons, int dejaPartenaires, int sansNom) {
        this.zonesAnalysees++;
        this.commercesTrouves += trouves;
        this.nouveaux += nouveaux;
        this.doublons += doublons;
        this.dejaPartenaires += dejaPartenaires;
        this.sansNom += sansNom;
    }

    public void zoneEnErreur(String message) {
        this.zonesAnalysees++;
        this.zonesEnErreur++;
        this.message = message == null ? null : message.substring(0, Math.min(300, message.length()));
    }

    public void scores(int recalcules, String modele) {
        this.scoresRecalcules = recalcules;
        this.modeleScore = modele;
    }

    public void terminer(Instant quand) {
        this.fin = quand;
        this.zoneCourante = null;
        this.statut = zonesTotal == 0 || zonesEnErreur == zonesTotal ? Statut.ECHEC : zonesEnErreur > 0 ? Statut.PARTIELLE : Statut.TERMINEE;
        if (zonesTotal == 0) this.message = "Aucune zone configurée : rien à explorer.";
    }

    public void echouer(String message, Instant quand) {
        this.fin = quand;
        this.zoneCourante = null;
        this.statut = Statut.ECHEC;
        this.message = message == null ? null : message.substring(0, Math.min(300, message.length()));
    }
}
