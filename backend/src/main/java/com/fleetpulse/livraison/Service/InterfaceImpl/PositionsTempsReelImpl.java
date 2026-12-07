package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Config.RedisFleetPulse;
import com.fleetpulse.livraison.Model.Livreur;
import com.fleetpulse.livraison.Repository.LivreurRepository;
import com.fleetpulse.livraison.Service.Distances;
import com.fleetpulse.livraison.Service.Interface.PositionsTempsReel;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.geo.Distance;
import org.springframework.data.geo.Metrics;
import org.springframework.data.geo.Point;
import org.springframework.data.redis.connection.RedisGeoCommands;
import org.springframework.data.redis.domain.geo.GeoReference;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dernieres positions des coursiers dans un index geographique Redis (GEOADD / GEOSEARCH, docs/REDIS.md).
 *
 * <p>MySQL reste la source de verite (Livreur.derniereLatitude...) : chaque position retenue y est ecrite, puis
 * copiee dans Redis. La question « quels coursiers sont a moins de 3 km de ce commerce ? » est alors posee a Redis,
 * qui la resout avec son index (tri par distance) sans parcourir la table des coursiers ; sans Redis, le meme calcul
 * est fait sur MySQL (haversine sur les coursiers dont la position est connue). Les positions de plus de
 * {@link #FRAICHEUR} sont ignorees dans les deux cas.
 */
@Component
public class PositionsTempsReelImpl implements PositionsTempsReel {
    static final String CLE_GEO = RedisFleetPulse.PREFIXE + "livreurs:positions";
    static final String CLE_DATES = RedisFleetPulse.PREFIXE + "livreurs:positions:date";
    static final Duration FRAICHEUR = Duration.ofMinutes(10);
    static final int LIMITE_MAX = 50;

    @Autowired private RedisFleetPulse redis;
    @Autowired private LivreurRepository livreurs;

    /** Copie la position retenue dans l'index Redis (rien si Redis est absent : MySQL a deja la position). */
    @Override
    public void publier(Long livreurId, double latitude, double longitude, Instant date) {
        if (livreurId == null) return;
        redis.ecrire(r -> {
            r.opsForGeo().add(CLE_GEO, new Point(longitude, latitude), livreurId.toString());
            r.opsForHash().put(CLE_DATES, livreurId.toString(), String.valueOf(date.toEpochMilli()));
        }, () -> { });
    }

    /** Coursiers dont la position recente est dans le rayon, du plus proche au plus loin. */
    @Override
    @Transactional(readOnly = true)
    public List<Proche> autour(double latitude, double longitude, double rayonKm, int limite, boolean disponiblesSeulement) {
        ZoneServiceImpl.position(latitude, longitude);
        if (!(rayonKm > 0 && rayonKm <= 50)) throw new IllegalArgumentException("Rayon : entre 0 et 50 km.");
        int n = Math.max(1, Math.min(limite, LIMITE_MAX));
        Instant limiteFraicheur = Instant.now().minus(FRAICHEUR);
        List<Proche> resultat = redis.executer(r -> {
            var args = RedisGeoCommands.GeoSearchCommandArgs.newGeoSearchArgs().includeDistance().sortAscending().limit(LIMITE_MAX * 2L);
            var trouves = r.opsForGeo().search(CLE_GEO, GeoReference.fromCoordinate(longitude, latitude), new Distance(rayonKm, Metrics.KILOMETERS), args);
            if (trouves == null) return List.<Proche>of();
            Map<Long, Double> distances = new LinkedHashMap<>();
            trouves.getContent().forEach(g -> distances.put(Long.valueOf(g.getContent().getName()), g.getDistance().getValue()));
            if (distances.isEmpty()) return List.<Proche>of();
            List<Object> dates = r.opsForHash().multiGet(CLE_DATES, new ArrayList<>(distances.keySet().stream().map(String::valueOf).toList()));
            Map<Long, Livreur> parId = new HashMap<>();
            livreurs.findAllById(distances.keySet()).forEach(l -> parId.put(l.getId(), l));
            List<Proche> proches = new ArrayList<>();
            int i = 0;
            for (var e : distances.entrySet()) {
                Object d = dates.get(i++);
                Instant date = d == null ? null : Instant.ofEpochMilli(Long.parseLong(d.toString()));
                Livreur l = parId.get(e.getKey());
                if (l == null || date == null || date.isBefore(limiteFraicheur)) continue;
                if (disponiblesSeulement && !l.estDisponible()) continue;
                proches.add(new Proche(l.getId(), l.getPrenom(), arrondi(e.getValue()), date, l.estDisponible(), "redis"));
            }
            return proches;
        }, () -> depuisMySql(latitude, longitude, rayonKm, limiteFraicheur, disponiblesSeulement));
        return resultat.stream().limit(n).toList();
    }

    /** Repli : meme question posee a MySQL. */
    List<Proche> depuisMySql(double latitude, double longitude, double rayonKm, Instant limiteFraicheur, boolean disponiblesSeulement) {
        return livreurs.findAll().stream()
                .filter(l -> l.positionConnue() && l.getDernierePositionLe() != null && !l.getDernierePositionLe().isBefore(limiteFraicheur))
                .filter(l -> !disponiblesSeulement || l.estDisponible())
                .map(l -> new Proche(l.getId(), l.getPrenom(), arrondi(Distances.km(latitude, longitude, l.getDerniereLatitude(), l.getDerniereLongitude())),
                        l.getDernierePositionLe(), l.estDisponible(), "mysql"))
                .filter(p -> p.km() <= rayonKm)
                .sorted(Comparator.comparingDouble(Proche::km).thenComparing(Proche::livreurId))
                .toList();
    }

    /** Au demarrage, l'index Redis est reconstruit depuis MySQL (positions recentes) : un Redis vide n'oublie personne. */
    @EventListener(ApplicationReadyEvent.class)
    @Transactional(readOnly = true)
    public void reconstruire() {
        if (!redis.disponible()) return;
        Instant limite = Instant.now().minus(FRAICHEUR);
        for (Livreur l : livreurs.findAll())
            if (l.positionConnue() && l.getDernierePositionLe() != null && l.getDernierePositionLe().isAfter(limite))
                publier(l.getId(), l.getDerniereLatitude(), l.getDerniereLongitude(), l.getDernierePositionLe());
    }

    static double arrondi(double km) { return Math.round(km * 1000) / 1000.0; }
}
