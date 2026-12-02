package com.fleetpulse.livraison.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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
 */
@Component
public class MeteoService {
    private static final Logger log = LoggerFactory.getLogger(MeteoService.class);
    static final Duration VALIDITE = Duration.ofHours(3);
    static final Duration ATTENTE_APRES_ECHEC = Duration.ofMinutes(15);

    private final boolean actif;
    private final String url;
    private final double latitude, longitude;
    private final Duration delai;
    private final HttpClient http;
    private final JsonMapper json = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();
    private final Map<LocalDate, Double> pluie = new ConcurrentHashMap<>();
    private volatile Instant prochainAppel = Instant.EPOCH;

    public MeteoService(@Value("${app.meteo.actif:true}") boolean actif,
                        @Value("${app.meteo.url:https://api.open-meteo.com/v1/forecast}") String url,
                        @Value("${app.meteo.latitude:36.8065}") double latitude,
                        @Value("${app.meteo.longitude:10.1815}") double longitude,
                        @Value("${app.meteo.delai-ms:2500}") long delaiMs) {
        this.actif = actif && url != null && !url.isBlank();
        this.url = url == null ? "" : url.trim();
        this.latitude = latitude;
        this.longitude = longitude;
        this.delai = Duration.ofMillis(Math.max(200, delaiMs));
        this.http = HttpClient.newBuilder().connectTimeout(delai).build();
    }

    public boolean actif() { return actif; }

    /** Cumul de pluie du jour en mm ; 0 si inconnu (hors de la fenetre, service indisponible ou desactive). */
    public double pluieMm(LocalDate jour) {
        if (!actif || jour == null) return 0;
        rafraichir();
        return pluie.getOrDefault(jour, 0.0);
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
            for (int i = 0; i < Math.min(q.time().size(), q.precipitation_sum().size()); i++) {
                Double mm = q.precipitation_sum().get(i);
                pluie.put(LocalDate.parse(q.time().get(i)), mm == null || mm < 0 ? 0.0 : mm);
            }
            prochainAppel = maintenant.plus(VALIDITE);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.warn("Météo indisponible ({}), pluie = 0", e.getMessage());
        }
    }
}
