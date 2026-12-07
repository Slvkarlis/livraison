package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Service.Interface.ServiceIa;
import jakarta.annotation.PostConstruct;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Client du service d'IA Python (dossier ia/, FastAPI) : regroupement en lots (US-403) et ETA predictive (US-406).
 *
 * <p>Toujours facultatif (cahier des charges §4.1) : sans URL configuree, ou si le service ne repond pas dans
 * le delai, chaque methode renvoie vide et l'appelant applique les regles Java (mode degrade).
 */
@Component
public class ServiceIaImpl implements ServiceIa {
    private static final Logger log = LoggerFactory.getLogger(ServiceIaImpl.class);
    @Value("${app.ia.url:}") private String url;
    @Value("${app.ia.delai-ms:800}") private long delaiMs;
    private Duration delai;
    private HttpClient http;
    private final JsonMapper json = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();

    @PostConstruct
    void initialiser() {
        url = url == null ? "" : url.trim().replaceAll("/+$", "");
        delai = Duration.ofMillis(Math.max(100, delaiMs));
        // HTTP/1.1 : en http:// clair, le client Java tente sinon une montee en HTTP/2 (en-tete Upgrade: h2c) que
        // uvicorn refuse ; le corps du POST est alors perdu et le service repond 422 (regles appliquees a tort).
        http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(delai).build();
    }

    @Override
    public boolean actif() { return !url.isEmpty(); }

    @Override
    public Optional<PredictionEta> predireEta(CaracteristiquesEta c) {
        return appeler("/v1/eta", c, PredictionEta.class)
                .filter(p -> Double.isFinite(p.preparationMin()) && Double.isFinite(p.trajetMin())
                        && p.preparationMin() >= 0 && p.trajetMin() >= 0 && p.preparationMin() < 600 && p.trajetMin() < 600)
                .map(p -> p.margeMin() == null || (Double.isFinite(p.margeMin()) && p.margeMin() >= 0 && p.margeMin() <= 120) ? p
                        : new PredictionEta(p.preparationMin(), p.trajetMin(), p.modele()));
    }

    @Override
    public Optional<ReponseLots> proposerLots(DemandeLots demande) {
        return appeler("/v1/lots", demande, ReponseLots.class).filter(r -> r.lots() != null);
    }

    @Override
    public Optional<ReponsePrevisions> predireDemande(RequeteDemande requete) {
        if (requete == null || requete.creneaux() == null || requete.creneaux().isEmpty()) return Optional.empty();
        // Calcul plus long qu'une ETA (moyennes sur l'historique) : delai d'au moins 5 s
        return appeler("/v1/demande/predire", requete, ReponsePrevisions.class, delai.compareTo(DELAI_LOT) > 0 ? delai : DELAI_LOT)
                .filter(r -> r.previsions() != null && r.previsions().size() == requete.creneaux().size()
                        && r.previsions().stream().allMatch(p -> Double.isFinite(p.commandesPrevues()) && p.commandesPrevues() >= 0));
    }

    @Override
    public Optional<ReponseScores> scorerProspects(List<ProspectIa> prospects) {
        if (prospects.isEmpty()) return Optional.empty();
        // Jusqu'a 200 prospects par appel (~1,3 s) : delai des traitements par lot, comme la prevision
        return appeler("/v1/prospection/score", prospects, ReponseScores.class, delai.compareTo(DELAI_LOT) > 0 ? delai : DELAI_LOT)
                .filter(r -> r.scores() != null && r.scores().size() == prospects.size()
                        && r.scores().stream().allMatch(sc -> sc.score() >= 0 && sc.score() <= 100));
    }

    /** Reentrainement distant (US-806) : jeu = liste de lignes au format du contrat ia/CONTRATS.md. */
    @Override
    public Optional<Map<String, Object>> reentrainer(String modele, Object jeu) {
        // Un entrainement prend plusieurs secondes (controle, calibration, modele final)
        return appeler("/v1/entrainement/" + modele, jeu, (Class<Map<String, Object>>) (Class<?>) Map.class, DELAI_ENTRAINEMENT);
    }

    static final Duration DELAI_LOT = Duration.ofSeconds(5);
    static final Duration DELAI_ENTRAINEMENT = Duration.ofMinutes(3);

    private <T> Optional<T> appeler(String chemin, Object corps, Class<T> type) {
        return appeler(chemin, corps, type, delai);
    }

    private <T> Optional<T> appeler(String chemin, Object corps, Class<T> type, Duration attente) {
        if (!actif()) return Optional.empty();
        try {
            HttpRequest requete = HttpRequest.newBuilder(URI.create(url + chemin)).timeout(attente)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(corps))).build();
            HttpResponse<String> reponse = http.send(requete, HttpResponse.BodyHandlers.ofString());
            if (reponse.statusCode() != 200) {
                log.warn("Service d'IA {} : statut {}, regles appliquees", chemin, reponse.statusCode());
                return Optional.empty();
            }
            return Optional.ofNullable(json.readValue(reponse.body(), type));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (Exception e) {
            // Mode degrade : l'IA ne bloque jamais une commande
            log.warn("Service d'IA {} indisponible ({}), regles appliquees", chemin, e.getMessage());
            return Optional.empty();
        }
    }
}
