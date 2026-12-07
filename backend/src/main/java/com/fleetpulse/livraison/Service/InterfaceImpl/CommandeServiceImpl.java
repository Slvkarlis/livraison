package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.*;
import com.fleetpulse.livraison.Dto.MarketplaceDto.*;
import com.fleetpulse.livraison.Model.*;
import com.fleetpulse.livraison.Model.enums.*;
import com.fleetpulse.livraison.Repository.*;
import com.fleetpulse.livraison.Service.Interface.CatalogueService;
import com.fleetpulse.livraison.Service.Interface.CommandeService;
import com.fleetpulse.livraison.Service.Interface.CommandeWorkflow;
import com.fleetpulse.livraison.Service.Interface.PaiementQuartierService;
import com.fleetpulse.livraison.Service.Interface.QuartierService;
import com.fleetpulse.livraison.Service.Interface.ZoneService;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class CommandeServiceImpl implements CommandeService {
    @org.springframework.beans.factory.annotation.Autowired private QuartierService quartier;
    @org.springframework.beans.factory.annotation.Autowired private PaiementQuartierService cartes;
    @Autowired private ClientRepository clients;
    @Autowired private PartenaireRepository partenaires;
    @Autowired private ProduitRepository produits;
    @Autowired private LivraisonRepository commandes;
    @Autowired private CatalogueService catalogue;
    @Autowired private ZoneService zones;
    @Autowired private CommandeWorkflow workflow;
    @Autowired private HistoriqueStatutRepository historique;
    @Value("${app.commandes.minimum:1}") private BigDecimal minimum;
    @Value("${app.commandes.maximum:1000}") private BigDecimal maximum;
    @Value("${app.commandes.actives-max:3}") private int activesMax;
    @Value("${app.commandes.intervalle-secondes:30}") private int intervalle;
    private static final Set<StatutLivraison> ACTIVES = EnumSet.of(StatutLivraison.PENDING_PARTNER, StatutLivraison.ACCEPTEE,
            StatutLivraison.EN_PREPARATION, StatutLivraison.PRETE, StatutLivraison.AFFECTEE, StatutLivraison.RECUPEREE,
            StatutLivraison.EN_COURS, StatutLivraison.A_PROXIMITE, StatutLivraison.ARRIVEE);

    private void verifier(PanierRequest r) {
        if (r == null || r.partenaireId() == null || r.adresseId() == null || r.lignes() == null || r.lignes().isEmpty() || r.lignes().size() > 50)
            throw new IllegalArgumentException("Choisissez un partenaire, une adresse et de 1 à 50 produits.");
        if (r.notes() != null && r.notes().length() > 500) throw new IllegalArgumentException("Notes : 500 caractères maximum.");
        Set<Long> ids = new HashSet<>();
        for (Article a : r.lignes()) {
            if (a == null || a.produitId() == null || a.quantite() == null || a.quantite() < 1 || a.quantite() > 99 || !ids.add(a.produitId()))
                throw new IllegalArgumentException("Quantité de 1 à 99 ; chaque produit doit apparaître une seule fois.");
        }
    }
    @Override
    public DevisVue devis(String email, PanierRequest r) {
        verifier(r);
        // Même ordre de verrouillage que la validation et les changements de catalogue.
        clients.verrouiller(email).orElseThrow(MarketplaceException::absent);
        return calculer(email, r);
    }
    private DevisVue calculer(String email, PanierRequest r) {
        AdresseLivraison adresse = catalogue.adresse(email, r.adresseId());
        Zone zone = zones.desservie(adresse.getLatitude(), adresse.getLongitude());
        Partenaire p = partenaires.verrouiller(r.partenaireId()).orElseThrow(MarketplaceException::absent);
        zones.rattacher(p);
        if (!p.isActif() || !p.accepteCommandes(Instant.now())) throw MarketplaceException.conflit("Le commerce est fermé, en pause ou hors de ses horaires.");
        if (p.getZone() == null || !p.getZone().getId().equals(zone.getId())) throw new IllegalArgumentException("Ce partenaire ne dessert pas cette adresse.");
        if (r.modeChoisi() == ModeLivraison.QUARTIER && (quartier == null || !quartier.autorise(p)))
            throw MarketplaceException.conflit("La livraison de quartier n'est pas proposée par ce commerce. Choisissez la livraison privée.");
        List<LigneVue> lignes = new ArrayList<>();
        for (Article a : r.lignes().stream().sorted(Comparator.comparing(Article::produitId)).toList()) {
            Produit produit = produits.findById(a.produitId()).orElseThrow(MarketplaceException::absent);
            if (!produit.getPartenaire().getId().equals(p.getId())) throw new IllegalArgumentException("Le panier doit contenir les produits d'un seul partenaire.");
            if (!produit.isDisponible()) throw MarketplaceException.conflit("Le produit « " + produit.getNom() + " » est indisponible.");
            BigDecimal prix = produit.getPrix();
            lignes.add(new LigneVue(produit.getId(), produit.getNom(), a.quantite(), prix, prix.multiply(BigDecimal.valueOf(a.quantite()))));
        }
        BigDecimal articles = lignes.stream().map(LigneVue::sousTotal).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(3);
        GroupeQuartier groupe = r.modeChoisi() != ModeLivraison.QUARTIER || quartier == null ? null
                : quartier.disponible(p, zone.getId(), adresse.getLatitude(), adresse.getLongitude(), Instant.now()).orElse(null);
        BigDecimal frais = groupe == null ? zone.getFraisLivraison() : quartier.prixAdhesion(groupe, zone.getFraisLivraison());
        BigDecimal total = articles.add(frais).setScale(3);
        if (articles.compareTo(minimum) < 0 || total.compareTo(maximum) > 0)
            throw new IllegalArgumentException("Montant invalide : articles minimum " + minimum + " DT, total maximum " + maximum + " DT.");
        String empreinte = hash(p.getId() + "|" + p.getNomCommerce() + "|" + zone.getId() + "|" + zone.getNom() + "|"
                + adresse.getAdresse() + "|" + adresse.getLatitude() + "|" + adresse.getLongitude() + "|" + lignes + "|" + total + "|" + (groupe == null ? "" : groupe.getId()) + "|" + r.modeChoisi());
        var offre = groupe == null ? null : new QuartierDto.GroupeProche(groupe.getId(), p.getId(), p.getNomCommerce(), groupe.getCommandes().size(),
                groupe.getCommandes().size() == 2 ? BigDecimal.ONE : groupe.getReductionDeux(), frais, groupe.getExpiration(),
                Math.max(0, Duration.between(Instant.now(), groupe.getExpiration()).toSeconds()));
        return new DevisVue(p.getId(), p.getNomCommerce(), zone.getNom(), lignes, articles, frais, total, empreinte, offre, r.modeChoisi());
    }
    @Override
    public LivraisonResponse commander(String email, PanierRequest r) {
        verifier(r);
        if (r.cleIdempotence() == null || !r.cleIdempotence().matches("[a-zA-Z0-9_-]{16,100}"))
            throw new IllegalArgumentException("Clé d'idempotence obligatoire (16 à 100 caractères).");
        if (r.devisEmpreinte() == null || !r.devisEmpreinte().matches("[a-f0-9]{64}"))
            throw new IllegalArgumentException("Vérifiez le devis avant de confirmer.");
        Client c = clients.verrouiller(email).orElseThrow(MarketplaceException::absent);
        String cle = c.getId() + ":" + r.cleIdempotence();
        String requete = hash(r.partenaireId() + "|" + r.adresseId() + "|" + r.lignes().stream().sorted(Comparator.comparing(Article::produitId)).toList()
                + "|" + (r.notes() == null ? "" : r.notes().trim()) + "|" + r.devisEmpreinte() + "|" + (r.modePaiement() == null ? ModePaiement.COD : r.modePaiement()) + "|" + r.modeChoisi());
        Optional<Livraison> existante = commandes.findByCleIdempotence(cle);
        if (existante.isPresent()) {
            if (!requete.equals(existante.get().getEmpreinteRequete())) throw MarketplaceException.conflit("Cette clé a déjà servi pour un autre panier.");
            return LivraisonResponse.from(existante.get());
        }
        if (commandes.countByClientIdAndStatutIn(c.getId(), ACTIVES) >= activesMax)
            throw MarketplaceException.conflit("Nombre maximal de commandes actives atteint (" + activesMax + ").");
        commandes.findFirstByClientIdOrderByDateCreationDesc(c.getId()).ifPresent(derniere -> {
            if (derniere.getDateCreation().isAfter(Instant.now().minusSeconds(intervalle)))
                throw new MarketplaceException(429, "TROP_DE_DEMANDES", "Patientez " + intervalle + " secondes entre deux commandes.");
        });
        DevisVue d = calculer(email, r);
        if (!d.empreinte().equals(r.devisEmpreinte())) throw MarketplaceException.conflit("Le panier ou les frais ont changé. Vérifiez le nouveau devis.");
        AdresseLivraison a = catalogue.adresse(email, r.adresseId());
        Livraison l = new Livraison();
        c.passerCommande(l); l.setPartenaire(partenaires.getReferenceById(r.partenaireId())); l.setNomPartenaire(d.nomPartenaire()); l.setNomZone(d.zoneNom());
        l.setCodeSuivi("FP-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT));
        l.setAdresse(a.getAdresse()); l.setLatitude(a.getLatitude()); l.setLongitude(a.getLongitude());
        // Champs historiques conservés ; aucune promesse de délai ni décision partenaire au Sprint 2.
        l.setCreneauDebut(Instant.now()); l.setCreneauFin(l.getCreneauDebut()); l.setTypeLivraison(TypeLivraison.IMMEDIATE);
        l.setModeLivraison(r.modeChoisi());
        l.setStatut(StatutLivraison.PENDING_PARTNER); l.setModePaiement(ModePaiement.COD); l.setStatutPaiement(StatutPaiement.A_LA_LIVRAISON);
        if (r.modePaiement() == ModePaiement.CARTE) { l.setModePaiement(ModePaiement.CARTE); l.setStatutPaiement(StatutPaiement.EN_ATTENTE); }
        l.setNotes(r.notes() == null ? null : r.notes().trim()); l.setFraisLivraison(d.fraisLivraison().doubleValue());
        l.setCleIdempotence(cle); l.setEmpreinteRequete(requete);
        for (LigneVue article : d.lignes()) {
            LigneCommande ligne = new LigneCommande(); ligne.setCommande(l); ligne.setProduit(produits.getReferenceById(article.produitId()));
            ligne.setNomProduit(article.nomProduit()); ligne.setQuantite(article.quantite()); ligne.setPrixUnitaire(article.prixUnitaire()); ligne.setSousTotal(article.sousTotal()); l.getLignes().add(ligne);
        }
        l.calculerTotal(); l.setMontantACollecter(l.getTotal().doubleValue());
        Livraison creee = commandes.saveAndFlush(l);
        if (r.modeChoisi() == ModeLivraison.QUARTIER && quartier != null) quartier.inscrire(creee, d.groupeDisponible() == null ? null : d.groupeDisponible().id(),
                l.getPartenaire().getZone().getFraisLivraison(), d.fraisLivraison(), Instant.now());
        if (l.getModePaiement() == ModePaiement.CARTE) { cartes.ouvrir(l, d.total()); l.setMontantACollecter(0); }
        workflow.creer(creee, c);
        return LivraisonResponse.from(creee);
    }
    /** Suivi client : etapes de sa commande. Commande d'un autre client : 404. */
    @Override
    @Transactional(readOnly = true)
    public List<com.fleetpulse.livraison.Dto.CommandePartenaireDto.HistoriqueVue> historique(String email, Long id) {
        Livraison c = commandes.findById(id).filter(l -> l.getClient().getEmail().equals(email)).orElseThrow(MarketplaceException::absent);
        return historique.findAllByCommandeIdOrderByDateAscIdAsc(c.getId()).stream()
                .map(com.fleetpulse.livraison.Dto.CommandePartenaireDto.HistoriqueVue::from).toList();
    }

    private static final Set<StatutLivraison> ANNULABLES = EnumSet.of(StatutLivraison.PENDING_PARTNER, StatutLivraison.ACCEPTEE);
    static final int MOTIF_ANNULATION_MAX = 300;

    /** US-2B12 : annulation sans frais tant que la commande est en attente ou acceptee. Rejouer ne change rien. */
    @Override
    public LivraisonResponse annuler(String email, Long id, AnnulationRequest r) {
        String motif = r == null || r.motif() == null || r.motif().isBlank() ? null : r.motif().trim();
        if (motif != null && motif.length() > MOTIF_ANNULATION_MAX)
            throw new IllegalArgumentException("Motif : " + MOTIF_ANNULATION_MAX + " caractères maximum.");
        // Meme ordre de verrouillage que la creation : client puis commande (limite de commandes actives).
        Client c = clients.verrouiller(email).orElseThrow(MarketplaceException::absent);
        Livraison l = commandes.verrouiller(id).filter(x -> x.getClient().getId().equals(c.getId())).orElseThrow(MarketplaceException::absent);
        if (l.getStatut() == StatutLivraison.ANNULEE) return LivraisonResponse.from(l);
        if (!ANNULABLES.contains(l.getStatut()))
            throw MarketplaceException.conflit("La préparation a commencé : la commande ne peut plus être annulée.");
        workflow.transition(l, StatutLivraison.ANNULEE, c, "Annulée par le client" + (motif == null ? "" : " : " + motif));
        l.setAnnuleeLe(Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS));
        l.setMotifAnnulation(motif);
        return LivraisonResponse.from(l);
    }
    private static String hash(String s) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
