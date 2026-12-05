package com.fleetpulse.livraison.Service;

import com.fleetpulse.livraison.Dto.ProspectDto.DecouverteVue;
import com.fleetpulse.livraison.Dto.ProspectDto.EtatDecouverte;
import com.fleetpulse.livraison.Model.DecouverteProspects;
import com.fleetpulse.livraison.Model.DecouverteProspects.Declencheur;
import com.fleetpulse.livraison.Model.DecouverteProspects.Statut;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Model.Prospect;
import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Model.enums.ActionAudit;
import com.fleetpulse.livraison.Repository.DecouverteProspectsRepository;
import com.fleetpulse.livraison.Repository.PartenaireRepository;
import com.fleetpulse.livraison.Repository.ProspectRepository;
import com.fleetpulse.livraison.Repository.ZoneRepository;
import com.fleetpulse.livraison.Service.ClientOverpass.CommerceOsm;
import jakarta.annotation.PreDestroy;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Decouverte automatique des prospects : chaque zone est exploree sur OpenStreetMap, les commerces inconnus sont
 * ajoutes, puis tous les prospects ouverts sont notes par l'IA (ou la regle de repli).
 *
 * <p>Ecartes : objets sans nom, hors du polygone de la zone, deja connus (meme objet OSM, ou meme nom a moins de 60 m,
 * cas des imports manuels), commerces deja partenaires (meme nom a moins de 60 m, ou tout partenaire a moins de 20 m).
 * Memes regles que le notebook ia/notebooks/FleetPulse_Prospection.ipynb.
 *
 * <p>Une seule execution a la fois, en arriere-plan ; les compteurs sont enregistres zone par zone (progression visible).
 * Le contact des commerces reste humain : la decouverte ne fait que proposer et classer.
 */
@Service
public class DecouverteProspectsService {
    private static final Logger log = LoggerFactory.getLogger(DecouverteProspectsService.class);
    static final ZoneId FUSEAU = ZoneId.of("Africa/Tunis");
    static final double RAYON_DOUBLON_M = 60, RAYON_PARTENAIRE_M = 20;
    static final Duration RECENT = Duration.ofDays(7);

    private final DecouverteProspectsRepository decouvertes;
    private final ZoneRepository zones;
    private final ProspectRepository prospects;
    private final PartenaireRepository partenaires;
    private final ProspectionService prospection;
    private final ClientOverpass overpass;
    private final AuditService audit;
    private final boolean auto;
    private final String cron;
    private final String frequence;
    private final long pauseMs;
    private final long repriseMs;
    private final AtomicBoolean enCours = new AtomicBoolean();
    private final ExecutorService executeur = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "decouverte-prospects");
        t.setDaemon(true);
        return t;
    });

    public DecouverteProspectsService(DecouverteProspectsRepository decouvertes, ZoneRepository zones, ProspectRepository prospects,
                                      PartenaireRepository partenaires, ProspectionService prospection, ClientOverpass overpass, AuditService audit,
                                      @Value("${app.prospection.auto:true}") boolean auto,
                                      @Value("${app.prospection.decouverte-cron:0 0 3 * * MON}") String cron,
                                      @Value("${app.prospection.frequence:Chaque lundi à 3 h}") String frequence,
                                      @Value("${app.prospection.pause-entre-zones-ms:5000}") long pauseMs,
                                      @Value("${app.prospection.reprise-zones-ms:60000}") long repriseMs) {
        this.decouvertes = decouvertes;
        this.zones = zones;
        this.prospects = prospects;
        this.partenaires = partenaires;
        this.prospection = prospection;
        this.overpass = overpass;
        this.audit = audit;
        this.auto = auto;
        this.cron = cron;
        this.frequence = frequence;
        this.pauseMs = Math.max(0, pauseMs);
        this.repriseMs = Math.max(0, repriseMs);
    }

    @PreDestroy void arreter() { executeur.shutdownNow(); }

    /** Une execution laissee EN_COURS par un arret du serveur est close au redemarrage. */
    @EventListener(ApplicationReadyEvent.class)
    public void cloreLesInterrompues() {
        for (DecouverteProspects d : decouvertes.findAllByStatut(Statut.EN_COURS)) {
            d.echouer("Interrompue par un redémarrage du serveur.", Instant.now());
            decouvertes.save(d);
        }
    }

    /** Lance une execution en arriere-plan ; 409 si une autre tourne deja. */
    public DecouverteVue lancer(Declencheur declencheur) {
        if (!enCours.compareAndSet(false, true)) throw MarketplaceException.conflit("Une découverte est déjà en cours.");
        try {
            String acteur = declencheur == Declencheur.AUTOMATIQUE ? "planificateur" : acteurCourant();
            DecouverteProspects d = decouvertes.save(new DecouverteProspects(declencheur, zones.findAllByOrderByIdAsc().size(), Instant.now()));
            executeur.execute(() -> {
                try { executer(d.getId(), acteur); }
                finally { enCours.set(false); }
            });
            return DecouverteVue.from(d);
        } catch (RuntimeException e) {
            enCours.set(false);
            throw e;
        }
    }

    /** Planificateur : rien si une execution tourne deja. */
    public void lancerSiLibre(Declencheur declencheur) {
        try { lancer(declencheur); }
        catch (MarketplaceException e) { log.info("Découverte planifiée ignorée : {}", e.getMessage()); }
    }

    /** Vrai si aucune execution aboutie depuis plus d'une semaine (serveur eteint le lundi a 3 h, premier demarrage). */
    public boolean enRetard() {
        return decouvertes.findTopByStatutInOrderByDebutDesc(List.of(Statut.TERMINEE, Statut.PARTIELLE))
                .map(d -> d.getDebut().isBefore(Instant.now().minus(RECENT))).orElse(true);
    }

    public EtatDecouverte etat() {
        Instant prochaine = null;
        if (auto) {
            try {
                ZonedDateTime n = CronExpression.parse(cron).next(ZonedDateTime.now(FUSEAU));
                prochaine = n == null ? null : n.toInstant();
            } catch (IllegalArgumentException e) {
                log.warn("Planification de la découverte invalide : {}", cron);
            }
        }
        Instant depuis = Instant.now().minus(RECENT);
        int recents = (int) prospects.findAll().stream().filter(p -> p.getDecouverteId() != null && p.getCreeLe() != null && p.getCreeLe().isAfter(depuis)).count();
        List<DecouverteVue> historique = decouvertes.findTop8ByOrderByDebutDesc().stream().map(DecouverteVue::from).toList();
        return new EtatDecouverte(auto, enCours.get(), prochaine, auto ? frequence : null,
                historique.isEmpty() ? null : historique.get(0), historique, recents);
    }

    // ---------------------------------------------------------------- execution

    void executer(Long id, String acteur) {
        DecouverteProspects d = decouvertes.findById(id).orElseThrow();
        try {
            List<Zone> liste = zones.findAllByOrderByIdAsc();
            List<Repere> connus = new ArrayList<>();
            Set<String> osmConnus = new HashSet<>();
            for (Prospect p : prospects.findAll()) {
                connus.add(new Repere(normaliser(p.getNom()), p.getLatitude(), p.getLongitude()));
                if (p.getOsmId() != null) osmConnus.add(p.getOsmId());
            }
            List<Repere> commerces = partenaires.findAll().stream().filter(p -> p.getLatitude() != null && p.getLongitude() != null)
                    .map(p -> new Repere(normaliser(nomPartenaire(p)), p.getLatitude(), p.getLongitude())).toList();
            // Deux passes : une zone en echec (serveur public sature) est reprise une fois, apres une attente
            List<Zone> aFaire = liste;
            for (int passe = 0; passe < 2 && !aFaire.isEmpty(); passe++) {
                if (passe > 0 && repriseMs > 0) Thread.sleep(repriseMs);
                List<Zone> echecs = new ArrayList<>();
                for (int i = 0; i < aFaire.size(); i++) {
                    Zone zone = aFaire.get(i);
                    d.zoneEnCours(passe == 0 ? zone.getNom() : zone.getNom() + " (nouvel essai)");
                    d = decouvertes.save(d);
                    try {
                        List<CommerceOsm> trouves = overpass.commerces(zone.getMinLatitude(), zone.getMinLongitude(), zone.getMaxLatitude(), zone.getMaxLongitude());
                        Tri tri = trier(trouves, zone, osmConnus, connus, commerces);
                        int ajoutes = prospection.ajouterDecouverts(tri.nouveaux(), zone, id);
                        prospection.rafraichirCoordonnees(trouves);   // deja connus : telephone, site, horaires a jour
                        d.zoneTerminee(tri.dansZone(), ajoutes, tri.doublons(), tri.dejaPartenaires(), tri.sansNom());
                    } catch (RuntimeException e) {
                        log.warn("Découverte, zone {} : {}", zone.getNom(), e.getMessage());
                        if (passe == 0) echecs.add(zone);
                        else d.zoneEnErreur(zone.getNom() + " : " + e.getMessage());
                    }
                    d = decouvertes.save(d);
                    if (pauseMs > 0 && i < aFaire.size() - 1) Thread.sleep(pauseMs);   // serveurs publics : pas de rafale
                }
                aFaire = echecs;
            }
            d.scores(prospection.scorer(), prospection.dernierModeleScore());
            d.terminer(Instant.now());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            d.echouer("Interrompue.", Instant.now());
        } catch (RuntimeException e) {
            log.warn("Découverte interrompue : {}", e.getMessage());
            d.echouer(e.getMessage(), Instant.now());
        }
        d = decouvertes.save(d);
        audit.enregistrerPar(acteur, ActionAudit.PROSPECTS_DECOUVERTS, "DECOUVERTE", d.getId(),
                d.getNouveaux() + " nouveaux commerces sur " + d.getCommercesTrouves() + " analysés (" + d.getStatut() + ")");
    }

    // ---------------------------------------------------------------- tri des commerces trouves

    record Repere(String nom, double latitude, double longitude) { }

    record Tri(List<CommerceOsm> nouveaux, int dansZone, int doublons, int dejaPartenaires, int sansNom) { }

    /** Repartit les commerces d'une zone ; osmConnus et connus sont completes avec les nouveaux (zones suivantes). */
    static Tri trier(List<CommerceOsm> trouves, Zone zone, Set<String> osmConnus, List<Repere> connus, List<Repere> partenaires) {
        List<CommerceOsm> nouveaux = new ArrayList<>();
        int dansZone = 0, doublons = 0, dejaPartenaires = 0, sansNom = 0;
        for (CommerceOsm c : trouves) {
            if (!zone.contient(c.latitude(), c.longitude())) continue;
            dansZone++;
            if (c.nom() == null || c.nom().isBlank()) { sansNom++; continue; }
            String nom = normaliser(c.nom());
            if (osmConnus.contains(c.osmId()) || proche(connus, nom, c, RAYON_DOUBLON_M, false)) { doublons++; continue; }
            if (proche(partenaires, nom, c, RAYON_DOUBLON_M, false) || proche(partenaires, nom, c, RAYON_PARTENAIRE_M, true)) {
                dejaPartenaires++;
                continue;
            }
            nouveaux.add(c);
            osmConnus.add(c.osmId());
            connus.add(new Repere(nom, c.latitude(), c.longitude()));
        }
        return new Tri(nouveaux, dansZone, doublons, dejaPartenaires, sansNom);
    }

    private static boolean proche(List<Repere> reperes, String nom, CommerceOsm c, double rayonM, boolean quelNomQuIlSoit) {
        for (Repere r : reperes)
            if ((quelNomQuIlSoit || r.nom().equals(nom)) && Distances.km(r.latitude(), r.longitude(), c.latitude(), c.longitude()) * 1000 <= rayonM)
                return true;
        return false;
    }

    /** Minuscules sans accents ni ponctuation, espaces reduits : « Pâtisserie  Él-Amel » -> « patisserie elamel ». */
    static String normaliser(String nom) {
        if (nom == null) return "";
        String s = Normalizer.normalize(nom, Normalizer.Form.NFKD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        return s.replaceAll("[^a-z0-9 ]", "").replaceAll("\\s+", " ").strip();
    }

    private static String nomPartenaire(Partenaire p) {
        return p.getNomCommerce() != null ? p.getNomCommerce() : "";
    }

    private static String acteurCourant() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        return a != null && a.isAuthenticated() ? a.getName() : "anonyme";
    }
}
