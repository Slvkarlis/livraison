package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Service.Interface.MeteoService;
import com.fleetpulse.livraison.Service.MessagesStatut;
import jakarta.annotation.PostConstruct;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import com.fleetpulse.livraison.Model.MeteoJour;
import com.fleetpulse.livraison.Repository.MeteoJourRepository;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Pluie du jour (mm) a Tunis, pour l'IA : la pluie augmente les commandes et ralentit les trajets.
 *
 * <p>Source : Open-Meteo (gratuit, sans cle). Un seul appel couvre les 92 derniers jours et les 16 prochains ; la reponse
 * est gardee 3 heures en memoire. Toujours facultatif : desactive (app.meteo.actif=false), hors ligne ou en erreur,
 * la pluie vaut 0 et l'IA prevoit comme par temps sec. Un echec n'est retente qu'apres 15 minutes.
 *
 * <p>Les jours passes sont conserves dans la table meteo_jour (journal permanent) : c'est elle qui est lue d'abord.
 * Les donnees de demonstration y deposent leur pluie simulee (source SIMULATION), qui n'est jamais remplacee.
 */
@Component
public class MeteoServiceImpl implements MeteoService {
    private static final Logger log = LoggerFactory.getLogger(MeteoServiceImpl.class);
    static final Duration VALIDITE = Duration.ofHours(3);
    static final Duration ATTENTE_APRES_ECHEC = Duration.ofMinutes(15);

    @Value("${app.meteo.actif:true}") private boolean actif;
    @Value("${app.meteo.url:https://api.open-meteo.com/v1/forecast}") private String url;
    @Value("${app.meteo.latitude:36.8065}") private double latitude;
    @Value("${app.meteo.longitude:10.1815}") private double longitude;
    @Value("${app.meteo.delai-ms:2500}") private long delaiMs;
    private Duration delai;
    private HttpClient http;
    private final JsonMapper json = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();
    private final Map<LocalDate, Double> pluie = new ConcurrentHashMap<>();
    private volatile Instant prochainAppel = Instant.EPOCH;
    /** Journal des jours passes (facultatif : absent dans les tests unitaires). */
    private MeteoJourRepository journal;
    private final Map<LocalDate, Double> journalLu = new ConcurrentHashMap<>();
    private final Set<LocalDate> absentsDuJournal = ConcurrentHashMap.newKeySet();

    /** Ecriture du journal dans sa propre transaction : un echec ne doit jamais annuler l'operation appelante. */
    private org.springframework.transaction.support.TransactionTemplate transactionJournal;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setJournal(MeteoJourRepository journal) { this.journal = journal; }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setTransactions(org.springframework.transaction.PlatformTransactionManager transactions) {
        transactionJournal = new org.springframework.transaction.support.TransactionTemplate(transactions);
        transactionJournal.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @PostConstruct
    void initialiser() {
        actif = actif && url != null && !url.isBlank();
        url = url == null ? "" : url.trim();
        delai = Duration.ofMillis(Math.max(200, delaiMs));
        http = HttpClient.newBuilder().connectTimeout(delai).build();
    }

    @Override
    public boolean actif() { return actif; }

    /** Cumul de pluie du jour en mm ; 0 si inconnu (hors de la fenetre, service indisponible ou desactive). */
    @Override
    public double pluieMm(LocalDate jour) {
        if (jour == null) return 0;
        Double releve = lireJournal(jour);
        if (releve != null) return releve;
        if (!actif) return 0;
        rafraichir();
        return pluie.getOrDefault(jour, 0.0);
    }

    /** Pluie de chaque jour d'une plage (graphiques BI) ; 0 pour les jours inconnus. */
    @Override
    public Map<LocalDate, Double> pluieEntre(LocalDate debut, LocalDate fin) {
        Map<LocalDate, Double> resultat = new TreeMap<>();
        if (journal != null) {
            try {
                for (MeteoJour m : journal.findAllByJourBetween(debut, fin)) journalLu.put(m.getJour(), m.getPluieMm());
            } catch (RuntimeException e) {
                log.warn("Journal météo illisible ({})", e.getMessage());
            }
        }
        for (LocalDate j = debut; !j.isAfter(fin); j = j.plusDays(1)) resultat.put(j, pluieMm(j));
        return resultat;
    }

    private Double lireJournal(LocalDate jour) {
        Double connu = journalLu.get(jour);
        if (connu != null || journal == null || absentsDuJournal.contains(jour)) return connu;
        try {
            Optional<MeteoJour> m = journal.findById(jour);
            if (m.isPresent()) {
                journalLu.put(jour, m.get().getPluieMm());
                return m.get().getPluieMm();
            }
            absentsDuJournal.add(jour);
        } catch (RuntimeException e) {
            log.warn("Journal météo illisible ({})", e.getMessage());
        }
        return null;
    }

    /** Conserve les jours passes du dernier releve (sans toucher aux jours deja journalises, simulation comprise). */
    private void journaliser(Map<LocalDate, Double> releves) {
        if (journal == null || transactionJournal == null || releves.isEmpty()) return;
        LocalDate aujourdhui = LocalDate.now(MessagesStatut.FUSEAU);
        try {
            transactionJournal.executeWithoutResult(t -> {
                List<LocalDate> passes = releves.keySet().stream().filter(j -> j.isBefore(aujourdhui)).toList();
                Set<LocalDate> deja = new HashSet<>();
                journal.findAllById(passes).forEach(m -> deja.add(m.getJour()));
                Instant maintenant = Instant.now();
                List<MeteoJour> nouveaux = passes.stream().filter(j -> !deja.contains(j))
                        .map(j -> new MeteoJour(j, releves.get(j), "OPEN_METEO", maintenant)).toList();
                if (!nouveaux.isEmpty()) journal.saveAll(nouveaux);
            });
            absentsDuJournal.clear();
        } catch (RuntimeException e) {
            log.warn("Journal météo non enregistré ({})", e.getMessage());
        }
    }

    record Quotidien(List<String> time, List<Double> precipitation_sum) { }
    record Reponse(Quotidien daily) { }

    private synchronized void rafraichir() {
        Instant maintenant = Instant.now();
        if (maintenant.isBefore(prochainAppel)) return;
        prochainAppel = maintenant.plus(ATTENTE_APRES_ECHEC);
        try {
            String requete = url + (url.contains("?") ? "&" : "?") + "latitude=" + latitude + "&longitude=" + longitude
                    + "&daily=precipitation_sum&timezone=Africa%2FTunis&past_days=92&forecast_days=16";
            HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(requete)).timeout(delai).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            if (r.statusCode() != 200) {
                log.warn("Météo : statut {}, pluie = 0", r.statusCode());
                return;
            }
            Quotidien q = json.readValue(r.body(), Reponse.class).daily();
            if (q == null || q.time() == null || q.precipitation_sum() == null) return;
            Map<LocalDate, Double> releves = new HashMap<>();
            for (int i = 0; i < Math.min(q.time().size(), q.precipitation_sum().size()); i++) {
                Double mm = q.precipitation_sum().get(i);
                if (mm != null && mm >= 0) releves.put(LocalDate.parse(q.time().get(i)), mm);
            }
            pluie.putAll(releves);
            prochainAppel = maintenant.plus(VALIDITE);
            journaliser(releves);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.warn("Météo indisponible ({}), pluie = 0", e.getMessage());
        }
    }
}
