package com.fleetpulse.livraison.Service;

import com.fleetpulse.livraison.Model.AffectationZone;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Repository.AffectationZoneRepository;
import com.fleetpulse.livraison.Repository.LivraisonRepository;
import com.fleetpulse.livraison.Repository.PartenaireRepository;
import com.fleetpulse.livraison.Repository.ZoneRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Prevision de la demande (Sprint 8).
 * US-804 : commandes attendues par zone et creneau horaire (service d'IA, ou moyenne historique si le service est indisponible).
 * US-805 : comparaison avec les coursiers disponibles et recommandation de renfort.
 * Le jeu exporte pour l'entrainement (CONTRATS.md, section demande) vient du meme calcul de creneaux.
 */
@Service @Transactional
public class PrevisionService {
    /** Creneaux ouvres : de 10 h a 22 h inclus (heure de Tunis). */
    static final int HEURE_DEBUT = 10;
    static final int HEURE_FIN = 22;
    /** Commandes qu'un coursier disponible peut absorber par heure (hypothese de pilotage, a calibrer en US-518). */
    static final double CAPACITE_PAR_COURSIER = 3.0;
    static final int FENETRE_JOURS = 90;
    static final int HISTORIQUE_REPLI_JOURS = 56;

    @Autowired private LivraisonRepository commandes;
    @Autowired private ZoneRepository zones;
    @Autowired private AffectationZoneRepository affectations;
    @Autowired private ServiceIa ia;
    @Autowired private PartenaireRepository partenaires;
    @Autowired private MeteoService meteo;
    /** Historique envoye au service d'IA pour ses moyennes passees (13 semaines). */
    static final int HISTORIQUE_IA_JOURS = 91;
    /** Fourchette de repli (sans IA) : +/- 1,28 ecart-type d'un comptage de Poisson, soit ~80 %. */
    static final double Z_80 = 1.2816;

    /**
     * Previsions recentes par jour. L'ecran Previsions demande en meme temps les previsions et les alertes : le meme
     * calcul (un appel au service d'IA de ~1,5 s) etait fait deux fois en parallele et depassait le delai du client web.
     * Les appels simultanes attendent le meme calcul. Duree de vie : celle du cache BI (0 en test : pas de cache).
     */
    @Value("${app.cache.bi.ttl-secondes:60}") private long cacheSecondes;
    private record EnCache(Instant le, CompletableFuture<List<Prevision>> previsions) { }
    private final Map<LocalDate, EnCache> cache = new ConcurrentHashMap<>();

    /** Ligne du jeu de demande : une zone, une date, une heure. */
    public record LigneDemande(Long zoneId, String date, int heure, int jourSemaine, boolean ferie, int partenairesOuverts, int commandes,
                               double pluieMm) { }

    /** Prevision pour un creneau : valeur attendue, fourchette a 80 % (min..max), contexte et source (ia ou moyenne). */
    public record Prevision(Long zoneId, String zone, String date, int heure, double commandesPrevues, double commandesMin,
                            double commandesMax, boolean ferie, double pluieMm, String source) { }

    /** Alerte de sous-couverture : prevision superieure a la capacite des coursiers disponibles. */
    public record AlerteCouverture(Long zoneId, String zone, String date, int heure, double commandesPrevues,
                                   double commandesMax, int coursiersDisponibles, double capaciteCommandes, int renfortRecommande) { }

    @Transactional(readOnly = true)
    public List<LigneDemande> jeuDemande(Instant depuis) {
        Instant debut = depuis == null ? Instant.now().minus(Duration.ofDays(FENETRE_JOURS)) : depuis;
        Map<String, Agregat> agregats = agreger(debut);
        List<LigneDemande> lignes = new ArrayList<>();
        LocalDate premier = ZonedDateTime.ofInstant(debut, MessagesStatut.FUSEAU).toLocalDate();
        LocalDate dernier = LocalDate.now(MessagesStatut.FUSEAU);
        Map<Long, List<Partenaire>> parZone = partenairesParZone();
        Map<LocalDate, Double> pluie = new HashMap<>();
        for (Zone zone : zones.findAllByOrderByIdAsc()) {
            List<Partenaire> commerces = parZone.getOrDefault(zone.getId(), List.of());
            for (LocalDate jour = premier; !jour.isAfter(dernier); jour = jour.plusDays(1)) {
                double mm = pluie.computeIfAbsent(jour, meteo::pluieMm);
                for (int heure = HEURE_DEBUT; heure <= HEURE_FIN; heure++) {
                    Agregat a = agregats.get(cle(zone.getId(), jour, heure));
                    lignes.add(new LigneDemande(zone.getId(), jour.toString(), heure, jour.getDayOfWeek().getValue(), JoursFeries.estFerie(jour),
                            ouverts(commerces, jour, heure), a == null ? 0 : a.commandes(), mm));
                }
            }
        }
        return lignes;
    }

    /**
     * Previsions d'un jour pour toutes les zones et creneaux ouverts. Le service d'IA recoit en un seul appel les creneaux
     * (jour ferie, pluie annoncee) et l'historique des 13 dernieres semaines ; sinon, moyenne historique du meme creneau.
     */
    @Transactional(readOnly = true)
    public List<Prevision> prevoir(LocalDate jour) {
        if (cacheSecondes <= 0) return calculer(jour);
        Instant maintenant = Instant.now();
        CompletableFuture<List<Prevision>> nouveau = new CompletableFuture<>();
        EnCache entree = cache.compute(jour, (k, v) -> v != null && v.le().plusSeconds(cacheSecondes).isAfter(maintenant)
                && !v.previsions().isCompletedExceptionally() ? v : new EnCache(maintenant, nouveau));
        if (entree.previsions() == nouveau) {
            try {
                nouveau.complete(calculer(jour));
            } catch (RuntimeException e) {
                nouveau.completeExceptionally(e);
                cache.remove(jour, entree);
                throw e;
            }
        }
        cache.entrySet().removeIf(x -> x.getValue().le().plusSeconds(cacheSecondes).isBefore(maintenant));
        return entree.previsions().join();
    }

    private List<Prevision> calculer(LocalDate jour) {
        List<Zone> toutes = zones.findAllByOrderByIdAsc();
        boolean ferie = JoursFeries.estFerie(jour);
        double pluie = meteo.pluieMm(jour);
        List<ServiceIa.CreneauIa> creneaux = new ArrayList<>();
        for (Zone z : toutes) {
            for (int heure = HEURE_DEBUT; heure <= HEURE_FIN; heure++) {
                creneaux.add(new ServiceIa.CreneauIa(z.getId(), jour.toString(), heure, ferie, pluie));
            }
        }
        Optional<ServiceIa.ReponsePrevisions> reponse = creneaux.isEmpty() || !ia.actif() ? Optional.empty()
                : ia.predireDemande(new ServiceIa.RequeteDemande(creneaux, historiqueIa(jour)));
        Map<String, Double> repli = reponse.isPresent() ? Map.of() : moyennesRepli(jour);
        List<Prevision> resultat = new ArrayList<>();
        Map<Long, String> nomsZones = new HashMap<>();
        toutes.forEach(z -> nomsZones.put(z.getId(), z.getNom()));
        for (int i = 0; i < creneaux.size(); i++) {
            ServiceIa.CreneauIa c = creneaux.get(i);
            double valeur, bas, haut;
            String source;
            if (reponse.isPresent()) {
                ServiceIa.PrevisionIa p = reponse.get().previsions().get(i);
                valeur = p.commandesPrevues();
                bas = p.bas() == null ? fourchetteBasse(valeur) : Math.min(valeur, p.bas());
                haut = p.haut() == null ? fourchetteHaute(valeur) : Math.max(valeur, p.haut());
                source = "ia:" + reponse.get().modele();
            } else {
                valeur = repli.getOrDefault(cle(c.zoneId(), c.heure()), 0.0);
                bas = fourchetteBasse(valeur);
                haut = fourchetteHaute(valeur);
                source = "moyenne-historique";
            }
            resultat.add(new Prevision(c.zoneId(), nomsZones.get(c.zoneId()), jour.toString(), c.heure(), round(valeur), round(bas),
                    round(haut), ferie, pluie, source));
        }
        return resultat;
    }

    /** Commandes passees par zone, date et heure (creneaux non vides), avant le jour prevu. */
    List<ServiceIa.HistoriqueIa> historiqueIa(LocalDate jour) {
        Instant depuis = jour.minusDays(HISTORIQUE_IA_JOURS).atStartOfDay(MessagesStatut.FUSEAU).toInstant();
        List<ServiceIa.HistoriqueIa> historique = new ArrayList<>();
        agreger(depuis).forEach((cle, a) -> {
            String[] k = cle.split("\\|");
            LocalDate date = LocalDate.parse(k[1]);
            int heure = Integer.parseInt(k[2]);
            if (date.isBefore(jour) && heure >= HEURE_DEBUT && heure <= HEURE_FIN)
                historique.add(new ServiceIa.HistoriqueIa(Long.valueOf(k[0]), k[1], heure, a.commandes()));
        });
        historique.sort(Comparator.comparing(ServiceIa.HistoriqueIa::date).thenComparing(ServiceIa.HistoriqueIa::heure)
                .thenComparing(ServiceIa.HistoriqueIa::zoneId));
        return historique;
    }

    static double fourchetteBasse(double moyenne) { return Math.max(0, Math.floor(moyenne - Z_80 * Math.sqrt(Math.max(moyenne, 0)))); }

    static double fourchetteHaute(double moyenne) { return Math.ceil(moyenne + Z_80 * Math.sqrt(Math.max(moyenne, 0))); }

    private Map<Long, List<Partenaire>> partenairesParZone() {
        Map<Long, List<Partenaire>> parZone = new HashMap<>();
        for (Partenaire p : partenaires.findAll())
            if (p.getZone() != null) parZone.computeIfAbsent(p.getZone().getId(), k -> new ArrayList<>()).add(p);
        return parZone;
    }

    /** Commerces ouverts sur le creneau d'une heure d'apres leurs horaires et jours d'ouverture (sans horaires : ouvert). */
    static int ouverts(List<Partenaire> commerces, LocalDate jour, int heure) {
        int n = 0;
        int bit = jour.getDayOfWeek().getValue() - 1, minute = heure * 60;
        for (Partenaire p : commerces) {
            if (((p.getJoursOuverts() >> bit) & 1) == 0) continue;
            Integer o = p.getHeureOuverture(), f = p.getHeureFermeture();
            boolean ouvert = o == null || f == null || (o <= f ? minute >= o && minute < f : minute >= o || minute < f);
            if (ouvert) n++;
        }
        return n;
    }

    /** US-805 : creneaux ou la demande prevue depasse la capacite des coursiers disponibles dans la zone. */
    @Transactional(readOnly = true)
    public List<AlerteCouverture> alertes(LocalDate jour) {
        Instant maintenant = Instant.now();
        Map<Long, Integer> dispo = new HashMap<>();
        for (Zone z : zones.findAllByOrderByIdAsc()) {
            long n = affectations.findAllByZoneId(z.getId()).stream()
                    .filter(a -> a.enVigueur(maintenant))
                    .filter(a -> a.getLivreur().estDisponible())
                    .map(AffectationZone::getLivreur).distinct().count();
            dispo.put(z.getId(), (int) n);
        }
        List<AlerteCouverture> alertes = new ArrayList<>();
        for (Prevision p : prevoir(jour)) {
            int coursiers = dispo.getOrDefault(p.zoneId(), 0);
            double capacite = coursiers * CAPACITE_PAR_COURSIER;
            if (p.commandesPrevues() > capacite) {
                double besoin = Math.max(p.commandesPrevues(), p.commandesMax());
                int renfort = (int) Math.ceil((besoin - capacite) / CAPACITE_PAR_COURSIER);
                alertes.add(new AlerteCouverture(p.zoneId(), p.zone(), p.date(), p.heure(), p.commandesPrevues(), p.commandesMax(),
                        coursiers, round(capacite), renfort));
            }
        }
        return alertes;
    }

    // ---------------------------------------------------------------- calculs

    private record Agregat(int commandes, Set<Long> partenaires) { }

    private static final class Compte {
        int commandes;
        final Set<Long> partenaires = new HashSet<>();
    }

    Map<String, Agregat> agreger(Instant debut) {
        Map<String, Compte> comptes = new HashMap<>();
        for (LivraisonRepository.ResumeCommande c : commandes.resumesDepuis(debut)) {
            if (c.getDateCreation() == null) continue;
            ZonedDateTime local = c.getDateCreation().atZone(MessagesStatut.FUSEAU);
            Compte compte = comptes.computeIfAbsent(cle(c.getZoneId(), local.toLocalDate(), local.getHour()), k -> new Compte());
            compte.commandes++;
            compte.partenaires.add(c.getPartenaireId());
        }
        Map<String, Agregat> resultat = new HashMap<>();
        comptes.forEach((k, v) -> resultat.put(k, new Agregat(v.commandes, Set.copyOf(v.partenaires))));
        return resultat;
    }

    /** Moyenne des commandes par zone, jour de semaine et heure, sur les dernieres semaines. */
    Map<String, Double> moyennesRepli(LocalDate jour) {
        Instant depuis = Instant.now().minus(Duration.ofDays(HISTORIQUE_REPLI_JOURS));
        Map<String, Agregat> agregats = agreger(depuis);
        Map<String, Double> moyennes = new HashMap<>();
        int jours = HISTORIQUE_REPLI_JOURS / 7;
        for (Zone z : zones.findAllByOrderByIdAsc()) {
            for (int heure = HEURE_DEBUT; heure <= HEURE_FIN; heure++) {
                int total = 0;
                for (int s = 1; s <= jours; s++) {
                    Agregat a = agregats.get(cle(z.getId(), jour.minusWeeks(s), heure));
                    if (a != null) total += a.commandes();
                }
                moyennes.put(cle(z.getId(), heure), (double) total / jours);
            }
        }
        return moyennes;
    }

    private static String cle(Long zoneId, LocalDate jour, int heure) { return zoneId + "|" + jour + "|" + heure; }
    private static String cle(Long zoneId, int heure) { return zoneId + "|" + heure; }

    static double round(double v) { return Math.round(v * 100.0) / 100.0; }
}
