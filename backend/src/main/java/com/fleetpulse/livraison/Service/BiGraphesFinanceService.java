package com.fleetpulse.livraison.Service;

import com.fleetpulse.livraison.Dto.FinanceDto.SoldeCoursierVue;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Model.SeuilAlerte;
import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Model.enums.TypeAlerte;
import com.fleetpulse.livraison.Repository.BiRepository;
import com.fleetpulse.livraison.Repository.PartenaireRepository;
import com.fleetpulse.livraison.Repository.SeuilAlerteRepository;
import com.fleetpulse.livraison.Repository.ZoneRepository;
import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.IsoFields;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Graphiques de la page BI Finance : une serie quotidienne sur la periode choisie et la periode precedente de meme
 * longueur (comparaison), detaillee par zone, par commerce et par heure de commande, plus l'etat actuel du cash.
 *
 * <p>Regles (identiques au tableau de bord) : volume d'affaires = montant des articles des commandes livrees, date de
 * livraison en heure de Tunis ; revenus FleetPulse = commission + frais de livraison - remuneration des coursiers ;
 * commandes creees et refusees par date de creation. Les jours sans activite valent 0 (series continues).
 */
@Service @Transactional(readOnly = true)
public class BiGraphesFinanceService {
    /** Periodes proposees a l'ecran : 7 jours, 4 et 8 semaines (jours de semaine alignes avec la periode precedente). */
    public static final Set<Integer> PERIODES = Set.of(7, 28, 56);
    static final int HEURE_DEBUT = 10, HEURE_FIN = 22, SEMAINES_ECARTS = 8;
    static final double PLUIE_MIN_MM = 1.0;

    @Autowired private BiRepository agregats;
    @Autowired private ZoneRepository zones;
    @Autowired private PartenaireRepository partenaires;
    @Autowired private SeuilAlerteRepository seuils;
    @Autowired private CaisseService caisses;
    @Autowired private MeteoService meteo;
    @Autowired private CacheBi cache;

    public record Jour(String date, double gmv, double revenus, double commission, double marge, double frais, double remuneration,
                       int livrees, int creees, int refusees, int[] heures, Map<Long, Double> zones, Map<Long, Double> partenaires) { }
    public record Evenement(String date, String type, String libelle, Double mm) { }
    @io.swagger.v3.oas.annotations.media.Schema(name = "ZoneGraphesFinance")
    public record ZoneVue(Long id, String nom) { }
    @io.swagger.v3.oas.annotations.media.Schema(name = "CommerceGraphesFinance")
    public record CommerceVue(Long id, String nom, String categorie, String zone) { }
    public record CashCoursier(String nom, double cash, long heures) { }
    public record EcartSemaine(String semaine, String lundi, double manque, double surplus, int depots, int avecEcart) { }
    public record GraphesFinance(String fin, int periode, List<Jour> jours, List<Evenement> evenements, List<ZoneVue> zones,
                                 List<CommerceVue> partenaires, List<CashCoursier> coursiers, double seuilCash, List<EcartSemaine> ecarts) { }

    public GraphesFinance graphes(Integer periode, LocalDate fin) {
        int n = periode == null ? 56 : periode;
        if (!PERIODES.contains(n)) throw new IllegalArgumentException("Période : 7, 28 ou 56 jours.");
        LocalDate dernier = fin == null ? LocalDate.now(MessagesStatut.FUSEAU) : fin;
        return cache.obtenir("finance:graphes:" + n + ":" + dernier, GraphesFinance.class, () -> calculer(n, dernier));
    }

    GraphesFinance calculer(int n, LocalDate dernier) {
        LocalDate premier = dernier.minusDays(2L * n - 1);
        Instant depuis = premier.atStartOfDay(MessagesStatut.FUSEAU).toInstant();
        Instant jusqua = dernier.plusDays(1).atStartOfDay(MessagesStatut.FUSEAU).toInstant();

        List<Zone> toutesZones = zones.findAllByOrderByIdAsc();
        List<Partenaire> commerces = partenaires.findAll().stream().sorted(Comparator.comparing(Partenaire::getId)).toList();
        Map<LocalDate, Cumul> parJour = new TreeMap<>();
        for (LocalDate j = premier; !j.isAfter(dernier); j = j.plusDays(1)) parJour.put(j, new Cumul(toutesZones, commerces));

        for (Object[] r : agregats.lignes("""
                select f.livreeLe, f.zoneId, p.id, f.montantArticles, f.commission, f.fraisLivraison, f.remunerationCoursier
                from FinanceCommande f left join f.partenaire p where f.livreeLe >= :depuis and f.livreeLe < :jusqua""", Map.of("depuis", depuis, "jusqua", jusqua))) {
            Cumul c = parJour.get(jourLocal((Instant) r[0]));
            if (c == null) continue;
            double articles = montant(r[3]);
            c.gmv += articles; c.commission += montant(r[4]); c.frais += montant(r[5]); c.remuneration += montant(r[6]); c.livrees++;
            if (r[1] != null) c.zones.merge((Long) r[1], articles, Double::sum);
            if (r[2] != null) c.partenaires.merge((Long) r[2], articles, Double::sum);
        }
        for (Object[] r : agregats.lignes("""
                select l.dateCreation, l.statut from Livraison l where l.dateCreation >= :depuis and l.dateCreation < :jusqua""",
                Map.of("depuis", depuis, "jusqua", jusqua))) {
            ZonedDateTime cree = ((Instant) r[0]).atZone(MessagesStatut.FUSEAU);
            Cumul c = parJour.get(cree.toLocalDate());
            if (c == null) continue;
            c.creees++;
            if (r[1] == StatutLivraison.REFUSEE) c.refusees++;
            if (cree.getHour() >= HEURE_DEBUT && cree.getHour() <= HEURE_FIN) c.heures[cree.getHour() - HEURE_DEBUT]++;
        }
        List<Jour> jours = new ArrayList<>();
        parJour.forEach((date, c) -> jours.add(c.vue(date)));

        return new GraphesFinance(dernier.toString(), n, jours, evenements(premier, dernier),
                toutesZones.stream().map(z -> new ZoneVue(z.getId(), z.getNom())).toList(),
                commerces.stream().map(p -> new CommerceVue(p.getId(), p.getNomCommerce(), p.getCategorie(),
                        p.getZone() == null ? "—" : nomCourt(p.getZone().getNom()))).toList(),
                cash(), seuils.findById(TypeAlerte.CASH_COURSIER).map(SeuilAlerte::getValeur).orElse(TypeAlerte.CASH_COURSIER.defaut).doubleValue(),
                ecarts(dernier));
    }

    /** Jours feries et jours de pluie (au moins 1 mm) de la plage, pour annoter les graphiques. */
    List<Evenement> evenements(LocalDate premier, LocalDate dernier) {
        List<Evenement> evts = new ArrayList<>();
        for (LocalDate j = premier; !j.isAfter(dernier); j = j.plusDays(1)) {
            final LocalDate jour = j;
            JoursFeries.libelle(jour).ifPresent(l -> evts.add(new Evenement(jour.toString(), "ferie", l, null)));
        }
        meteo.pluieEntre(premier, dernier).forEach((jour, mm) -> {
            if (mm >= PLUIE_MIN_MM) evts.add(new Evenement(jour.toString(), "pluie", "Pluie", arrondi(mm, 1)));
        });
        return evts;
    }

    /** Cash detenu par coursier (etat actuel) et anciennete du plus vieil encaissement non depose. */
    List<CashCoursier> cash() {
        Instant maintenant = Instant.now();
        return caisses.caisses().coursiers().stream().filter(s -> s.solde().signum() > 0).map((SoldeCoursierVue s) ->
                new CashCoursier(s.prenom() + (s.nom() == null || s.nom().isBlank() ? "" : " " + s.nom().charAt(0) + "."),
                        s.solde().doubleValue(), s.plusAncienne() == null ? 0 : Duration.between(s.plusAncienne(), maintenant).toHours())).toList();
    }

    /** Manques (ecarts negatifs) et surplus des depots de cash, par semaine du lundi au dimanche, 8 dernieres semaines. */
    List<EcartSemaine> ecarts(LocalDate dernier) {
        LocalDate lundiFin = dernier.minusDays(dernier.getDayOfWeek().getValue() - 1L);
        LocalDate lundiDebut = lundiFin.minusWeeks(SEMAINES_ECARTS - 1L);
        Map<LocalDate, double[]> parSemaine = new TreeMap<>();
        for (int k = 0; k < SEMAINES_ECARTS; k++) parSemaine.put(lundiDebut.plusWeeks(k), new double[4]);
        for (Object[] r : agregats.lignes("select d.date, d.ecart from DepotCash d where d.date >= :depuis and d.date < :jusqua",
                Map.of("depuis", lundiDebut.atStartOfDay(MessagesStatut.FUSEAU).toInstant(),
                        "jusqua", lundiFin.plusWeeks(1).atStartOfDay(MessagesStatut.FUSEAU).toInstant()))) {
            LocalDate jour = jourLocal((Instant) r[0]);
            double[] s = parSemaine.get(jour.minusDays(jour.getDayOfWeek().getValue() - 1L));
            if (s == null) continue;
            double ecart = montant(r[1]);
            if (ecart < 0) s[0] += ecart; else s[1] += ecart;
            s[2]++;
            if (ecart != 0) s[3]++;
        }
        List<EcartSemaine> resultat = new ArrayList<>();
        parSemaine.forEach((lundi, s) -> resultat.add(new EcartSemaine("S" + lundi.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR), lundi.toString(),
                arrondi(s[0], 3), arrondi(s[1], 3), (int) s[2], (int) s[3])));
        return resultat;
    }

    private static final class Cumul {
        double gmv, commission, frais, remuneration;
        int livrees, creees, refusees;
        final int[] heures = new int[HEURE_FIN - HEURE_DEBUT + 1];
        final Map<Long, Double> zones = new LinkedHashMap<>(), partenaires = new LinkedHashMap<>();

        Cumul(List<Zone> zs, List<Partenaire> ps) {
            zs.forEach(z -> zones.put(z.getId(), 0.0));
            ps.forEach(p -> partenaires.put(p.getId(), 0.0));
        }

        Jour vue(LocalDate date) {
            double marge = frais - remuneration;
            Map<Long, Double> z = new LinkedHashMap<>(), p = new LinkedHashMap<>();
            zones.forEach((k, v) -> z.put(k, arrondi(v, 3)));
            partenaires.forEach((k, v) -> p.put(k, arrondi(v, 3)));
            return new Jour(date.toString(), arrondi(gmv, 3), arrondi(commission + marge, 3), arrondi(commission, 3), arrondi(marge, 3),
                    arrondi(frais, 3), arrondi(remuneration, 3), livrees, creees, refusees, heures.clone(), z, p);
        }
    }

    static LocalDate jourLocal(Instant t) { return t.atZone(MessagesStatut.FUSEAU).toLocalDate(); }

    static String nomCourt(String nom) {
        if (nom == null) return "—";
        int tiret = nom.indexOf(" – ");
        return tiret > 0 ? nom.substring(0, tiret) : nom;
    }

    static double montant(Object v) { return v == null ? 0 : v instanceof BigDecimal b ? b.doubleValue() : ((Number) v).doubleValue(); }

    static double arrondi(double v, int decimales) {
        double f = Math.pow(10, decimales);
        return Math.round(v * f) / f;
    }
}
