package com.fleetpulse.livraison.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Commerces d'une emprise geographique, lus sur OpenStreetMap par l'API Overpass (gratuite, sans cle).
 *
 * <p>Meme requete et memes categories que le notebook ia/notebooks/FleetPulse_Prospection.ipynb. Donnees ouvertes
 * sous licence ODbL : l'interface cite « © contributeurs OpenStreetMap ». Deux serveurs publics, essayes dans l'ordre.
 */
@Component
public class ClientOverpass {
    private static final Logger log = LoggerFactory.getLogger(ClientOverpass.class);

    /** Categorie FleetPulse -> cle OSM -> valeurs (notebook, cellule CATEGORIES). */
    static final Map<String, Map<String, List<String>>> CATEGORIES = new LinkedHashMap<>();
    static {
        CATEGORIES.put("BOULANGERIE", Map.of("shop", List.of("bakery", "pastry", "confectionery")));
        CATEGORIES.put("RESTAURANT", Map.of("amenity", List.of("restaurant", "fast_food", "cafe", "ice_cream")));
        CATEGORIES.put("EPICERIE", Map.of("shop", List.of("convenience", "supermarket", "greengrocer", "butcher", "deli",
                "general", "grocery", "beverages", "seafood")));
        CATEGORIES.put("PHARMACIE", Map.of("amenity", List.of("pharmacy")));
    }

    /**
     * Un commerce trouve. nom vide si l'objet OSM n'a pas de nom. telephone, siteWeb et horaires : coordonnees
     * publiques du commerce saisies dans OpenStreetMap (null si absentes) ; siteWeb ne garde que http(s).
     */
    public record CommerceOsm(String osmId, String nom, String categorie, String adresse, double latitude, double longitude,
                              String telephone, String siteWeb, String horaires) {
        public CommerceOsm(String osmId, String nom, String categorie, String adresse, double latitude, double longitude) {
            this(osmId, nom, categorie, adresse, latitude, longitude, null, null, null);
        }
    }

    private static final java.util.regex.Pattern DOMAINE = java.util.regex.Pattern.compile("^[A-Za-z0-9][A-Za-z0-9.-]*[.][A-Za-z]{2,}(/[^\\s]*)?$");

    private final List<String> serveurs;
    private final Duration delai;
    private final long reessaiMs;
    private final HttpClient http;
    private final JsonMapper json = JsonMapper.builder().build();

    public ClientOverpass(@Value("${app.prospection.overpass-urls:https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter}") String urls,
                          @Value("${app.prospection.overpass-delai-ms:90000}") long delaiMs,
                          @Value("${app.prospection.overpass-reessai-ms:20000}") long reessaiMs) {
        this.serveurs = Arrays.stream(urls == null ? new String[0] : urls.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        this.delai = Duration.ofMillis(Math.max(1000, delaiMs));
        this.reessaiMs = Math.max(0, reessaiMs);
        this.http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(10)).build();
    }

    public boolean actif() { return !serveurs.isEmpty(); }

    /** Requete Overpass QL sur l'emprise (sud, ouest, nord, est). */
    static String requete(double sud, double ouest, double nord, double est) {
        Map<String, Set<String>> parCle = new TreeMap<>();
        CATEGORIES.values().forEach(regles -> regles.forEach((cle, valeurs) -> parCle.computeIfAbsent(cle, k -> new TreeSet<>()).addAll(valeurs)));
        StringBuilder q = new StringBuilder(String.format(Locale.ROOT, "[out:json][timeout:60][bbox:%.6f,%.6f,%.6f,%.6f];(", sud, ouest, nord, est));
        parCle.forEach((cle, valeurs) -> q.append("nwr[\"").append(cle).append("\"~\"^(").append(String.join("|", valeurs)).append(")$\"];"));
        return q.append(");out center tags;").toString();
    }

    static String categorie(JsonNode tags) {
        for (var c : CATEGORIES.entrySet())
            for (var r : c.getValue().entrySet())
                if (r.getValue().contains(texte(tags, r.getKey()))) return c.getKey();
        return "AUTRE";
    }

    /** Lit la reponse Overpass ; les chemins et relations portent leur centre dans « center ». */
    List<CommerceOsm> lire(String corps) {
        List<CommerceOsm> commerces = new ArrayList<>();
        for (JsonNode e : json.readTree(corps).path("elements")) {
            JsonNode tags = e.path("tags");
            JsonNode point = e.has("lat") ? e : e.path("center");
            if (!point.has("lat") || !point.has("lon")) continue;
            String nom = premier(texte(tags, "name:fr"), texte(tags, "name"), texte(tags, "name:ar"));
            String rue = String.join(" ", nonVides(texte(tags, "addr:housenumber"), texte(tags, "addr:street")));
            String adresse = String.join(", ", nonVides(rue, texte(tags, "addr:city")));
            commerces.add(new CommerceOsm(e.path("type").asString() + "/" + e.path("id").asString(), nom.length() > 120 ? nom.substring(0, 120) : nom,
                    categorie(tags), adresse.isEmpty() ? null : adresse.substring(0, Math.min(200, adresse.length())),
                    point.path("lat").asDouble(), point.path("lon").asDouble(),
                    borne(premier(texte(tags, "phone"), texte(tags, "contact:phone")).split(";")[0].strip(), 40),
                    siteWeb(premier(texte(tags, "website"), texte(tags, "contact:website"))),
                    borne(texte(tags, "opening_hours"), 200)));
        }
        return commerces;
    }

    private static String borne(String v, int max) {
        return v.isBlank() ? null : v.length() > max ? v.substring(0, max) : v;
    }

    /** Lien affichable tel quel : http(s) seulement (pas de « javascript: ») ; « exemple.tn » devient https://exemple.tn. */
    static String siteWeb(String v) {
        String s = v.split(";")[0].strip();
        String bas = s.toLowerCase(Locale.ROOT);
        if (bas.startsWith("https://") || bas.startsWith("http://")) return s.length() > 200 || s.contains(" ") ? null : s;
        return DOMAINE.matcher(s).matches() && s.length() <= 192 ? "https://" + s : null;
    }

    /**
     * Commerces de l'emprise. Chaque serveur est essaye, puis tous une seconde fois apres une pause (serveurs publics
     * souvent satures : HTTP 429/504, ou page d'erreur au lieu du JSON). Leve IllegalStateException si tout echoue.
     */
    public List<CommerceOsm> commerces(double sud, double ouest, double nord, double est) {
        if (!actif()) throw new IllegalStateException("Découverte désactivée : aucun serveur OpenStreetMap configuré.");
        String corps = "data=" + URLEncoder.encode(requete(sud, ouest, nord, est), StandardCharsets.UTF_8);
        String derniereErreur = "aucun serveur";
        for (int tour = 0; tour < 2; tour++) {
            if (tour > 0 && reessaiMs > 0) {
                try { Thread.sleep(reessaiMs); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new IllegalStateException("Découverte interrompue."); }
            }
            for (String url : serveurs) {
                Essai essai = essayer(url, corps);
                if (essai.commerces() != null) return essai.commerces();
                derniereErreur = essai.erreur();
                log.warn("OpenStreetMap (Overpass) {} : {}", url, derniereErreur);
            }
        }
        throw new IllegalStateException("OpenStreetMap injoignable (" + derniereErreur + ").");
    }

    /** Resultat d'un appel : les commerces lus, ou la raison de l'echec. */
    private record Essai(List<CommerceOsm> commerces, String erreur) {
        static Essai echec(String erreur) { return new Essai(null, erreur); }
    }

    private Essai essayer(String url, String corps) {
        try {
            HttpRequest r = HttpRequest.newBuilder(URI.create(url)).timeout(delai)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("User-Agent", "FleetPulse-projet-etudiant/1.0")
                    .POST(HttpRequest.BodyPublishers.ofString(corps)).build();
            HttpResponse<String> rep = http.send(r, HttpResponse.BodyHandlers.ofString());
            if (rep.statusCode() != 200) return Essai.echec("HTTP " + rep.statusCode());
            try { return new Essai(lire(rep.body()), null); }
            catch (tools.jackson.core.JacksonException e) { return Essai.echec("réponse illisible, serveur probablement saturé"); }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Découverte interrompue.");
        } catch (Exception e) {
            return Essai.echec(e.getClass().getSimpleName());
        }
    }

    private static String texte(JsonNode tags, String cle) {
        JsonNode v = tags.path(cle);
        return v.isString() ? v.asString().strip() : "";
    }

    private static String premier(String... valeurs) {
        for (String v : valeurs) if (!v.isBlank()) return v;
        return "";
    }

    private static List<String> nonVides(String... valeurs) {
        return Arrays.stream(valeurs).filter(v -> v != null && !v.isBlank()).toList();
    }
}
